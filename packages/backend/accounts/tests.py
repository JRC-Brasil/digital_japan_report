"""Testes de autenticacao do app accounts.

Valida login, refresh, me, logout e register (admin only).
"""
import pytest
import jwt
from django.conf import settings
from django.contrib.auth.models import User
from rest_framework.test import APIClient


@pytest.mark.django_db
class TestAuthEndpoints:
    """Testes dos 5 endpoints de autenticacao JWT."""

    def test_login_returns_tokens(self):
        """Verifica que login retorna access e refresh tokens."""
        User.objects.create_user(username='loginuser', password='pass12345')
        client = APIClient()
        response = client.post('/api/auth/login/', {
            'username': 'loginuser',
            'password': 'pass12345',
        }, format='json')
        assert response.status_code == 200
        assert 'access' in response.data
        assert 'refresh' in response.data

    def test_me_returns_user(self, api_client, user):
        """Verifica que /me/ retorna dados do usuario logado."""
        response = api_client.get('/api/auth/me/')
        assert response.status_code == 200
        assert response.data['username'] == user.username
        assert response.data['email'] == user.email
        assert 'id' in response.data
        assert 'is_staff' in response.data

    def test_refresh_returns_new_access(self):
        """Verifica que refresh retorna novo access token."""
        User.objects.create_user(username='refreshuser', password='pass12345')
        client = APIClient()
        login_response = client.post('/api/auth/login/', {
            'username': 'refreshuser',
            'password': 'pass12345',
        }, format='json')
        refresh_token = login_response.data['refresh']

        response = client.post('/api/auth/refresh/', {
            'refresh': refresh_token,
        }, format='json')
        assert response.status_code == 200
        assert 'access' in response.data

    def test_logout_blacklists_token(self):
        """Verifica que logout invalida o refresh token."""
        User.objects.create_user(username='logoutuser', password='pass12345')
        client = APIClient()
        login_response = client.post('/api/auth/login/', {
            'username': 'logoutuser',
            'password': 'pass12345',
        }, format='json')
        refresh_token = login_response.data['refresh']

        response = client.post('/api/auth/logout/', {
            'refresh': refresh_token,
        }, format='json')
        assert response.status_code == 200

        # Tentar usar o refresh token blacklisted deve falhar
        response = client.post('/api/auth/refresh/', {
            'refresh': refresh_token,
        }, format='json')
        assert response.status_code == 401

    def test_register_admin_only(self, api_client, admin_user):
        """Verifica que register requer staff e cria usuario."""
        # Usuario normal nao pode registrar
        normal_client = APIClient()
        normal_user = User.objects.create_user(
            username='normal', password='pass12345'
        )
        normal_client.force_authenticate(user=normal_user)
        response = normal_client.post('/api/auth/register/', {
            'username': 'newuser',
            'email': 'new@jrc.com',
            'password': 'newpass12345',
        }, format='json')
        assert response.status_code == 403

        # Admin pode registrar
        admin_client = APIClient()
        admin_client.force_authenticate(user=admin_user)
        response = admin_client.post('/api/auth/register/', {
            'username': 'newuser',
            'email': 'new@jrc.com',
            'password': 'newpass12345',
        }, format='json')
        assert response.status_code == 201
        assert response.data['username'] == 'newuser'

    def test_protected_route_without_token_returns_401(self):
        """Verifica que rotas protegidas retornam 401 sem token."""
        client = APIClient()
        response = client.get('/api/collaborators/')
        assert response.status_code == 401


@pytest.mark.django_db
class TestJwtContract:
    """Contrato dos tokens JWT e do hash de senha do Django.

    Trava o formato que o backend Node.js precisa aceitar durante a
    migracao: mesmos claims, mesma assinatura HS256, mesma blacklist e
    mesmo formato de hash de senha dos usuarios existentes.
    """

    def test_login_returns_tokens_with_simplejwt_claims(self):
        """Tokens de login expoem user_id, token_type, jti e expiracao."""
        user = User.objects.create_user(
            username='claimsuser', password='pass12345'
        )
        client = APIClient()
        response = client.post('/api/auth/login/', {
            'username': 'claimsuser',
            'password': 'pass12345',
        }, format='json')
        assert response.status_code == 200
        access = jwt.decode(
            response.data['access'],
            settings.SECRET_KEY,
            algorithms=['HS256'],
        )
        refresh = jwt.decode(
            response.data['refresh'],
            settings.SECRET_KEY,
            algorithms=['HS256'],
        )
        assert access['token_type'] == 'access'
        assert refresh['token_type'] == 'refresh'
        assert access['user_id'] == user.id
        assert refresh['user_id'] == user.id
        assert access['jti']
        assert refresh['jti']
        assert access['exp'] - access['iat'] == 30 * 60
        assert refresh['exp'] - refresh['iat'] == 24 * 60 * 60

    def test_access_token_authenticates_real_protected_routes(self):
        """Access token emitido no login funciona como Bearer real."""
        User.objects.create_user(username='beareruser', password='pass12345')
        login_client = APIClient()
        login = login_client.post('/api/auth/login/', {
            'username': 'beareruser',
            'password': 'pass12345',
        }, format='json')
        token = login.data['access']
        client = APIClient()
        me = client.get(
            '/api/auth/me/', HTTP_AUTHORIZATION=f'Bearer {token}'
        )
        assert me.status_code == 200
        assert me.data['username'] == 'beareruser'
        listing = client.get(
            '/api/collaborators/', HTTP_AUTHORIZATION=f'Bearer {token}'
        )
        assert listing.status_code == 200

    def test_password_hash_uses_django_pbkdf2_format(self):
        """Usuarios existentes usam hash pbkdf2_sha256 do Django."""
        user = User.objects.create_user(
            username='hashuser', password='pass12345'
        )
        user.refresh_from_db()
        assert user.password.startswith('pbkdf2_sha256$')
        assert user.check_password('pass12345') is True

    def test_refresh_rotates_token_and_blacklists_previous(self):
        """Refresh devolve novo par e invalida o refresh anterior."""
        User.objects.create_user(username='rotateuser', password='pass12345')
        client = APIClient()
        login = client.post('/api/auth/login/', {
            'username': 'rotateuser',
            'password': 'pass12345',
        }, format='json')
        old_refresh = login.data['refresh']

        rotated = client.post('/api/auth/refresh/', {
            'refresh': old_refresh,
        }, format='json')
        assert rotated.status_code == 200
        assert 'access' in rotated.data
        assert 'refresh' in rotated.data
        assert rotated.data['refresh'] != old_refresh

        reuse_old = client.post('/api/auth/refresh/', {
            'refresh': old_refresh,
        }, format='json')
        assert reuse_old.status_code == 401

        use_new = client.post('/api/auth/refresh/', {
            'refresh': rotated.data['refresh'],
        }, format='json')
        assert use_new.status_code == 200
        assert 'access' in use_new.data

    def test_refresh_invalid_token_returns_401(self):
        """Refresh com token invalido retorna 401."""
        client = APIClient()
        response = client.post('/api/auth/refresh/', {
            'refresh': 'token-invalido',
        }, format='json')
        assert response.status_code == 401

    def test_logout_with_invalid_token_returns_401(self):
        """Logout com token invalido retorna 401."""
        client = APIClient()
        response = client.post('/api/auth/logout/', {
            'refresh': 'token-invalido',
        }, format='json')
        assert response.status_code == 401

    def test_login_invalid_credentials_returns_401(self):
        """Senha errada e usuario inexistente retornam 401."""
        User.objects.create_user(username='wrongpass', password='pass12345')
        client = APIClient()
        wrong = client.post('/api/auth/login/', {
            'username': 'wrongpass',
            'password': 'wrongpass',
        }, format='json')
        assert wrong.status_code == 401
        missing = client.post('/api/auth/login/', {
            'username': 'naoexiste',
            'password': 'pass12345',
        }, format='json')
        assert missing.status_code == 401

    def test_me_unauthenticated_returns_401(self):
        """Endpoint /me/ exige autenticacao."""
        client = APIClient()
        response = client.get('/api/auth/me/')
        assert response.status_code == 401

    def test_register_requires_authentication(self):
        """Register sem autenticacao retorna 401."""
        client = APIClient()
        response = client.post('/api/auth/register/', {
            'username': 'newuser',
            'email': 'new@jrc.com',
            'password': 'newpass12345',
        }, format='json')
        assert response.status_code == 401

    def test_register_validates_password_and_returns_safe_fields(
        self, admin_api_client
    ):
        """Register valida senha, nao expoe password e cria usuario comum."""
        short = admin_api_client.post('/api/auth/register/', {
            'username': 'shortuser',
            'email': 'short@jrc.com',
            'password': '123',
        }, format='json')
        assert short.status_code == 400
        assert 'password' in short.data

        created = admin_api_client.post('/api/auth/register/', {
            'username': 'createduser',
            'email': 'created@jrc.com',
            'password': 'createdpass123',
        }, format='json')
        assert created.status_code == 201
        assert set(created.data.keys()) == {
            'id', 'username', 'email', 'is_staff'
        }
        assert created.data['username'] == 'createduser'
        assert created.data['is_staff'] is False
        assert 'password' not in created.data
        user = User.objects.get(username='createduser')
        assert user.check_password('createdpass123') is True

        duplicate = admin_api_client.post('/api/auth/register/', {
            'username': 'createduser',
            'email': 'other@jrc.com',
            'password': 'createdpass123',
        }, format='json')
        assert duplicate.status_code == 400
        assert 'username' in duplicate.data
