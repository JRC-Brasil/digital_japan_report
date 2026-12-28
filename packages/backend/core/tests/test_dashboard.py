"""Testes do endpoint de estatisticas do dashboard.

Caracteriza o contrato de GET /api/dashboard/stats/: chaves exatas,
contagens de colaboradores ativos/totais, maquinas, software, relatorios
e lista de hostnames sem criptografia. Sensor de paridade para a
migracao do backend para Node.js.
"""
import pytest
from django.utils import timezone

from core.models import Collaborator, Machine
from reports.models import Report


def _create_report(number, status='pending'):
    """Cria um relatorio de compliance com numero e status informados.

    Args:
        number: Numero identificador do relatorio (2 caracteres).
        status: Status inicial ('pending', 'generated' ou 'sent').

    Returns:
        Report: Instancia criada.
    """
    return Report.objects.create(
        number=number,
        name=f'Relatorio {number}',
        name_jp=f'レポート {number}',
        category='Categoria Teste',
        status=status,
    )


def _create_machine_without_encryption(hostname, service_tag, ip, mac):
    """Cria maquina com todos os flags de criptografia desligados.

    Args:
        hostname: Nome de rede da maquina.
        service_tag: Tag de servico unica.
        ip: Endereco IP unico.
        mac: Endereco MAC unico.

    Returns:
        Machine: Instancia criada sem nenhuma criptografia ativa.
    """
    return Machine.objects.create(
        hostname=hostname,
        model='Dell NoCrypto',
        type='desktop',
        service_tag=service_tag,
        operacional_system='Windows 10',
        ram_memory='8GB',
        disk_memory='256GB',
        ip=ip,
        mac_address=mac,
        administrator='TI',
        cod_jdb='JDBNC1',
        date_purchase=timezone.now().date(),
        crypto_disk=False,
        crypto_usb=False,
        crypto_memory_card=False,
    )


@pytest.mark.django_db
class TestDashboardStatsContract:
    """Contrato de GET /api/dashboard/stats/."""

    def test_stats_returns_exact_keys_and_counts(
        self, api_client, collaborator, machine, software
    ):
        """Resposta contem chaves exatas e contagens agregadas corretas.

        Args:
            api_client: Cliente autenticado.
            collaborator: Colaborador ativo e nao desligado.
            machine: Maquina com criptografia ativa.
            software: Software de teste.
        """
        Collaborator.objects.create(
            full_name='Fired User',
            domain_user='fired.user',
            status=True,
            date_hired=timezone.now().date(),
            fired=True,
            office='TI',
        )
        _create_machine_without_encryption(
            'PC-NOCRYPT-01', 'NC0001', '192.168.88.1', 'CC:CC:CC:CC:CC:01'
        )
        _create_report('01', 'pending')
        _create_report('02', 'generated')
        _create_report('03', 'pending')

        response = api_client.get('/api/dashboard/stats/')
        assert response.status_code == 200
        assert set(response.data.keys()) == {
            'active_collaborators',
            'total_collaborators',
            'total_machines',
            'total_software',
            'pending_reports',
            'total_reports',
            'machines_without_encryption',
        }
        assert response.data['active_collaborators'] == 1
        assert response.data['total_collaborators'] == 2
        assert response.data['total_machines'] == 2
        assert response.data['total_software'] == 1
        assert response.data['pending_reports'] == 2
        assert response.data['total_reports'] == 3
        assert response.data['machines_without_encryption'] == [
            'PC-NOCRYPT-01'
        ]

    def test_stats_with_empty_database(self, api_client):
        """Banco vazio retorna contagens zeradas e lista vazia.

        Args:
            api_client: Cliente autenticado.
        """
        response = api_client.get('/api/dashboard/stats/')
        assert response.status_code == 200
        assert response.data == {
            'active_collaborators': 0,
            'total_collaborators': 0,
            'total_machines': 0,
            'total_software': 0,
            'pending_reports': 0,
            'total_reports': 0,
            'machines_without_encryption': [],
        }

    def test_stats_unauthenticated_returns_401(self, unauthenticated_client):
        """Endpoint exige autenticacao.

        Args:
            unauthenticated_client: Cliente sem autenticacao.
        """
        response = unauthenticated_client.get('/api/dashboard/stats/')
        assert response.status_code == 401
