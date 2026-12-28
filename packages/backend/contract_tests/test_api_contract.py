"""Contrato HTTP black-box da API, reutilizavel entre Django e Node.js.

Os testes nao importam codigo do Django: falam HTTP puro contra a URL
definida em API_BASE_URL. Hoje rodam contra o backend Django; apos a
migracao, devem rodar contra o backend Node.js sem reescrita, servindo
de sensor de paridade.

Variaveis de ambiente:
    API_BASE_URL: URL base do backend (ex.: http://localhost:8000).
        Sem ela os testes sao pulados.
    CONTRACT_USERNAME: usuario para login (default: admin).
    CONTRACT_PASSWORD: senha para login (default: admin123).

Uso:
    API_BASE_URL=http://localhost:8000 pytest contract_tests -q
"""
import base64
import json
import os
import urllib.error
import urllib.request

import pytest

API_BASE_URL = os.environ.get('API_BASE_URL')
CONTRACT_USERNAME = os.environ.get('CONTRACT_USERNAME', 'admin')
CONTRACT_PASSWORD = os.environ.get('CONTRACT_PASSWORD', 'admin123')

pytestmark = pytest.mark.skipif(
    not API_BASE_URL,
    reason='Defina API_BASE_URL para rodar a suite de contrato HTTP.',
)

RESOURCE_ENDPOINTS = [
    '/api/collaborators/',
    '/api/machines/',
    '/api/software/',
    '/api/emails/',
    '/api/cellphones/',
    '/api/wifi/',
    '/api/antivirus/',
    '/api/servers/',
    '/api/server-access/',
    '/api/erp-access/',
    '/api/data-destroyed/',
    '/api/pen-drives/',
]


def _request(method, path, body=None, token=None):
    """Executa uma requisicao HTTP e devolve status, headers e corpo.

    Args:
        method: Verbo HTTP (GET, POST, etc.).
        path: Caminho iniciado por '/'.
        body: Dicionario serializado como JSON, ou None.
        token: Access token JWT para o header Authorization, ou None.

    Returns:
        tuple[int, dict, object]: Status HTTP, headers e corpo JSON
        (ou bytes quando nao for JSON).
    """
    url = f"{API_BASE_URL.rstrip('/')}{path}"
    data = json.dumps(body).encode('utf-8') if body is not None else None
    headers = {'Accept': 'application/json'}
    if data is not None:
        headers['Content-Type'] = 'application/json'
    if token:
        headers['Authorization'] = f'Bearer {token}'
    request = urllib.request.Request(
        url, data=data, headers=headers, method=method
    )
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            raw = response.read()
            status = response.status
            response_headers = dict(response.headers)
    except urllib.error.HTTPError as error:
        raw = error.read()
        status = error.code
        response_headers = dict(error.headers)
    try:
        parsed = json.loads(raw.decode('utf-8')) if raw else None
    except (UnicodeDecodeError, json.JSONDecodeError):
        parsed = raw
    return status, response_headers, parsed


def _decode_jwt_payload(token):
    """Decodifica o payload de um JWT sem validar assinatura.

    Args:
        token: JWT no formato header.payload.signature.

    Returns:
        dict: Payload JSON decodificado.
    """
    payload_b64 = token.split('.')[1]
    padding = '=' * (-len(payload_b64) % 4)
    return json.loads(base64.urlsafe_b64decode(payload_b64 + padding))


@pytest.fixture(scope='session')
def auth_tokens():
    """Autentica no backend e devolve access e refresh tokens.

    Returns:
        dict: Resposta do login com as chaves access e refresh.
    """
    status, _, body = _request('POST', '/api/auth/login/', {
        'username': CONTRACT_USERNAME,
        'password': CONTRACT_PASSWORD,
    })
    if status != 200:
        pytest.fail(
            f'Login de contrato falhou (HTTP {status}). '
            'Verifique CONTRACT_USERNAME/CONTRACT_PASSWORD e se o seed rodou.'
        )
    return body


@pytest.fixture(scope='session')
def access_token(auth_tokens):
    """Retorna o access token da sessao de contrato.

    Args:
        auth_tokens: Fixture com os tokens do login.

    Returns:
        str: Access token JWT.
    """
    return auth_tokens['access']


class TestHealthAndAuthContract:
    """Contrato de healthz, login, /me e autenticacao."""

    def test_healthz_public(self):
        """Healthz responde 200 com status ok sem autenticacao."""
        status, _, body = _request('GET', '/healthz/')
        assert status == 200
        assert body == {'status': 'ok'}

    def test_login_tokens_shape_and_claims(self, auth_tokens):
        """Login devolve access/refresh com claims do simplejwt.

        Args:
            auth_tokens: Fixture com os tokens do login.
        """
        assert set(auth_tokens.keys()) == {'access', 'refresh'}
        access = _decode_jwt_payload(auth_tokens['access'])
        refresh = _decode_jwt_payload(auth_tokens['refresh'])
        assert access['token_type'] == 'access'
        assert refresh['token_type'] == 'refresh'
        assert 'user_id' in access
        assert 'jti' in access
        assert 'exp' in access and 'iat' in access
        assert access['exp'] - access['iat'] == 30 * 60
        assert refresh['exp'] - refresh['iat'] == 24 * 60 * 60

    def test_me_requires_and_accepts_bearer_token(self, access_token):
        """ /me/ recusa sem token e aceita Bearer valido.

        Args:
            access_token: Access token JWT da sessao.
        """
        unauth_status, _, _ = _request('GET', '/api/auth/me/')
        assert unauth_status == 401
        status, _, body = _request(
            'GET', '/api/auth/me/', token=access_token
        )
        assert status == 200
        assert set(body.keys()) == {'id', 'username', 'email', 'is_staff'}


class TestResourceListContract:
    """Contrato de envelope e autenticacao dos 12 recursos."""

    @pytest.mark.parametrize('endpoint', RESOURCE_ENDPOINTS)
    def test_list_requires_authentication(self, endpoint):
        """Listagem sem token retorna 401.

        Args:
            endpoint: Rota do recurso.
        """
        status, _, _ = _request('GET', endpoint)
        assert status == 401

    @pytest.mark.parametrize('endpoint', RESOURCE_ENDPOINTS)
    def test_list_returns_drf_envelope(self, endpoint, access_token):
        """Listagem autenticada retorna count/next/previous/results.

        Args:
            endpoint: Rota do recurso.
            access_token: Access token JWT da sessao.
        """
        status, headers, body = _request(
            'GET', endpoint, token=access_token
        )
        assert status == 200
        assert headers.get('Content-Type', '').startswith(
            'application/json'
        )
        assert set(body.keys()) == {
            'count', 'next', 'previous', 'results'
        }
        assert isinstance(body['results'], list)

    def test_invalid_page_returns_404(self, access_token):
        """Pagina inexistente retorna 404 com detail.

        Args:
            access_token: Access token JWT da sessao.
        """
        status, _, body = _request(
            'GET', '/api/collaborators/?page=999', token=access_token
        )
        assert status == 404
        assert 'detail' in body


class TestFiltersSearchContract:
    """Contrato de filtros, busca e ordenacao aceitos via query string."""

    @pytest.mark.parametrize('path', [
        '/api/collaborators/?search=admin',
        '/api/collaborators/?status=true',
        '/api/collaborators/?ordering=-full_name',
        '/api/machines/?type=desktop',
        '/api/machines/?ordering=model',
        '/api/software/?departament=TI',
        '/api/software/?ordering=software_name',
        '/api/emails/?collaborator=1',
        '/api/cellphones/?status=true',
        '/api/wifi/?year=2026',
        '/api/antivirus/?year=2026',
        '/api/servers/?have_backup=true',
        '/api/pen-drives/?have_virus=false',
    ])
    def test_query_params_are_accepted(self, path, access_token):
        """Query params declarados retornam 200 com envelope DRF.

        Args:
            path: Caminho com query string.
            access_token: Access token JWT da sessao.
        """
        status, _, body = _request('GET', path, token=access_token)
        assert status == 200
        assert set(body.keys()) == {
            'count', 'next', 'previous', 'results'
        }


class TestDashboardAndReportsContract:
    """Contrato de dashboard stats e endpoints de relatorios."""

    def test_dashboard_stats_keys(self, access_token):
        """Dashboard retorna exatamente as chaves esperadas.

        Args:
            access_token: Access token JWT da sessao.
        """
        status, _, body = _request(
            'GET', '/api/dashboard/stats/', token=access_token
        )
        assert status == 200
        assert set(body.keys()) == {
            'active_collaborators',
            'total_collaborators',
            'total_machines',
            'total_software',
            'pending_reports',
            'total_reports',
            'machines_without_encryption',
        }

    def test_reports_list_contract(self, access_token):
        """Lista de relatorios traz os 19 registros e campos esperados.

        Args:
            access_token: Access token JWT da sessao.
        """
        status, _, body = _request(
            'GET', '/api/reports/', token=access_token
        )
        assert status == 200
        assert set(body.keys()) == {
            'count', 'next', 'previous', 'results'
        }
        assert body['count'] == 19
        if body['results']:
            assert set(body['results'][0].keys()) == {
                'id', 'number', 'name', 'name_jp', 'category',
                'last_generated', 'status',
            }

    def test_report_generate_unknown_returns_404(self, access_token):
        """Gerar relatorio inexistente retorna 404.

        Args:
            access_token: Access token JWT da sessao.
        """
        status, _, body = _request(
            'POST', '/api/reports/99/generate/', token=access_token
        )
        assert status == 404
        assert body == {'detail': 'Relatorio 99 nao encontrado.'}

    @pytest.mark.parametrize('fmt', ['pdf', 'xlsx'])
    def test_report_export_format_returns_404_from_drf_negotiation(
        self, fmt, access_token
    ):
        """Exportacao com format cai na negociacao do DRF (404).

        O placeholder 501 do view nao e alcancado via ?format= porque o
        DRF interpreta o parametro como renderer e rejeita formatos sem
        renderer antes da view. O teste trava esse estado atual.

        Args:
            fmt: Formato de exportacao.
            access_token: Access token JWT da sessao.
        """
        status, _, body = _request(
            'GET', f'/api/reports/01/?format={fmt}', token=access_token
        )
        assert status == 404
        assert set(body.keys()) == {'detail'}

    def test_report_export_without_format_returns_400(self, access_token):
        """Exportacao sem format retorna 400.

        Args:
            access_token: Access token JWT da sessao.
        """
        status, _, body = _request(
            'GET', '/api/reports/01/', token=access_token
        )
        assert status == 400
        assert body == {'detail': 'Use ?format=pdf or ?format=xlsx'}
