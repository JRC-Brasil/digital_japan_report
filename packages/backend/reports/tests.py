"""Testes de contrato HTTP do app reports.

Caracteriza listagem dos 19 relatorios, geracao de relatorio, exportacao
(placeholder 501 da spec 003), autenticacao e paginacao. Nao implementa
nem corrige funcionalidades: apenas trava o estado atual como sensor de
paridade para a migracao do backend para Node.js.
"""
import pytest

from reports.models import Report


def _create_reports(quantity, start=1):
    """Cria relatorios sequenciais com numeros de dois digitos.

    Args:
        quantity: Quantidade de relatorios a criar.
        start: Numero inicial da sequencia.

    Returns:
        list[Report]: Relatorios criados em ordem de numero.
    """
    created = []
    for offset in range(quantity):
        number = f'{start + offset:02d}'
        created.append(Report.objects.create(
            number=number,
            name=f'Relatorio {number}',
            name_jp=f'レポート {number}',
            category='Categoria Teste',
        ))
    return created


@pytest.mark.django_db
class TestReportListContract:
    """Contrato de GET /api/reports/."""

    def test_list_returns_paginated_envelope_and_fields(self, api_client):
        """Listagem retorna envelope DRF com os campos do serializer.

        Args:
            api_client: Cliente autenticado.
        """
        _create_reports(19)
        response = api_client.get('/api/reports/')
        assert response.status_code == 200
        assert set(response.data.keys()) == {
            'count', 'next', 'previous', 'results'
        }
        assert response.data['count'] == 19
        assert len(response.data['results']) == 19
        assert set(response.data['results'][0].keys()) == {
            'id', 'number', 'name', 'name_jp', 'category',
            'last_generated', 'status',
        }
        assert response.data['results'][0]['number'] == '01'
        assert response.data['results'][-1]['number'] == '19'
        assert response.data['results'][0]['status'] == 'pending'
        assert response.data['results'][0]['last_generated'] is None

    def test_list_paginates_at_20_items(self, api_client):
        """Acima de 20 relatorios a listagem quebra em paginas.

        Args:
            api_client: Cliente autenticado.
        """
        _create_reports(21)
        page1 = api_client.get('/api/reports/')
        assert page1.status_code == 200
        assert page1.data['count'] == 21
        assert len(page1.data['results']) == 20
        assert page1.data['next'] is not None
        page2 = api_client.get('/api/reports/?page=2')
        assert page2.status_code == 200
        assert len(page2.data['results']) == 1
        assert page2.data['results'][0]['number'] == '21'

    def test_list_unauthenticated_returns_401(self, unauthenticated_client):
        """Listagem exige autenticacao.

        Args:
            unauthenticated_client: Cliente sem autenticacao.
        """
        response = unauthenticated_client.get('/api/reports/')
        assert response.status_code == 401


@pytest.mark.django_db
class TestReportGenerateContract:
    """Contrato de POST /api/reports/<number>/generate/."""

    def test_generate_marks_report_as_generated(self, api_client):
        """POST marca status generated e preenche last_generated.

        Args:
            api_client: Cliente autenticado.
        """
        report = _create_reports(1)[0]
        response = api_client.post(f'/api/reports/{report.number}/generate/')
        assert response.status_code == 200
        assert set(response.data.keys()) == {'status', 'last_generated'}
        assert response.data['status'] == 'generated'
        assert response.data['last_generated'] is not None
        report.refresh_from_db()
        assert report.status == 'generated'
        assert report.last_generated is not None

    def test_generate_unknown_report_returns_404(self, api_client):
        """Numero inexistente retorna 404 com detail atual.

        Args:
            api_client: Cliente autenticado.
        """
        response = api_client.post('/api/reports/99/generate/')
        assert response.status_code == 404
        assert response.data == {'detail': 'Relatorio 99 nao encontrado.'}

    def test_generate_unauthenticated_returns_401(
        self, unauthenticated_client
    ):
        """Geracao exige autenticacao.

        Args:
            unauthenticated_client: Cliente sem autenticacao.
        """
        response = unauthenticated_client.post('/api/reports/01/generate/')
        assert response.status_code == 401


@pytest.mark.django_db
class TestReportExportContract:
    """Contrato de GET /api/reports/<number>/?format=... (placeholder).

    Atencao ao comportamento real: o DRF usa o query param ``format`` para
    negociacao de conteudo. Como nao existe renderer pdf/xlsx/csv, a
    requisicao e rejeitada com 404 antes de chegar a view; o ramo 501 do
    ReportExportView so e alcancavel fora desse caminho. Os testes travam
    esse estado atual.
    """

    @pytest.mark.parametrize('fmt', ['pdf', 'xlsx'])
    def test_export_known_format_returns_404_from_drf_negotiation(
        self, api_client, fmt
    ):
        """?format=pdf|xlsx cai na negociacao do DRF e responde 404.

        Args:
            api_client: Cliente autenticado.
            fmt: Formato solicitado na query string.
        """
        _create_reports(1)
        response = api_client.get(f'/api/reports/01/?format={fmt}')
        assert response.status_code == 404
        assert set(response.data.keys()) == {'detail'}

    def test_export_without_format_returns_400(self, api_client):
        """Sem query param format retorna 400 com orientacao de uso.

        Args:
            api_client: Cliente autenticado.
        """
        _create_reports(1)
        response = api_client.get('/api/reports/01/')
        assert response.status_code == 400
        assert response.data == {
            'detail': 'Use ?format=pdf or ?format=xlsx'
        }

    def test_export_invalid_format_returns_404_from_drf_negotiation(
        self, api_client
    ):
        """Formato desconhecido tambem cai na negociacao do DRF (404).

        Args:
            api_client: Cliente autenticado.
        """
        _create_reports(1)
        response = api_client.get('/api/reports/01/?format=csv')
        assert response.status_code == 404
        assert set(response.data.keys()) == {'detail'}

    def test_export_unknown_number_with_format_returns_404(
        self, api_client
    ):
        """Numero inexistente com format responde 404 da negociacao.

        Args:
            api_client: Cliente autenticado.
        """
        response = api_client.get('/api/reports/99/?format=pdf')
        assert response.status_code == 404
        assert set(response.data.keys()) == {'detail'}

    def test_export_unauthenticated_with_format_returns_404(
        self, unauthenticated_client
    ):
        """Com format, a negociacao do DRF ocorre antes da permissao (404).

        Args:
            unauthenticated_client: Cliente sem autenticacao.
        """
        response = unauthenticated_client.get('/api/reports/01/?format=pdf')
        assert response.status_code == 404

    def test_export_unauthenticated_without_format_returns_401(
        self, unauthenticated_client
    ):
        """Sem format, a view roda e exige autenticacao (401).

        Args:
            unauthenticated_client: Cliente sem autenticacao.
        """
        response = unauthenticated_client.get('/api/reports/01/')
        assert response.status_code == 401
