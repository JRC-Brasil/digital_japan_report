"""Testes de contrato das rotas raiz do projeto.

Caracteriza o endpoint publico de saude (/healthz/) e o 404 para rotas
inexistentes. Sensor de paridade para a migracao do backend para Node.js.
"""
import json


class TestHealthzContract:
    """Contrato de GET /healthz/."""

    def test_healthz_returns_ok_without_auth_or_database(self, client):
        """Healthz responde 200 com JSON e nao depende de autenticacao/banco.

        O teste nao usa marcador django_db: se o endpoint tentar acessar o
        banco, o pytest-django bloqueia e o teste falha.

        Args:
            client: Cliente HTTP do Django sem autenticacao.
        """
        response = client.get('/healthz/')
        assert response.status_code == 200
        assert response['Content-Type'].startswith('application/json')
        assert json.loads(response.content) == {'status': 'ok'}


class TestNotFoundContract:
    """Contrato de rota inexistente."""

    def test_unknown_route_returns_404(self, client):
        """Rota desconhecida retorna 404.

        Args:
            client: Cliente HTTP do Django sem autenticacao.
        """
        response = client.get('/rota-inexistente/')
        assert response.status_code == 404
