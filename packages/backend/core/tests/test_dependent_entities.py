"""Testes de contrato HTTP das 9 entidades dependentes do app core.

Caracteriza o comportamento atual da API para Email, Cellphone, Wifi,
AntiVirus, Server, ServerAccess, ServerErpAccess, DataDestroyed e
PenDrive: CRUD completo, paginacao, filtros, busca, soft delete e
autenticacao. Os testes nao alteram codigo de producao; servem de
sensor de paridade para a migracao do backend para Node.js.
"""
import pytest
from django.utils import timezone

from core.models import (
    AntiVirus,
    Cellphone,
    Collaborator,
    DataDestroyed,
    Email,
    Machine,
    PenDrive,
    Server,
    ServerAccess,
    ServerErpAccess,
    Wifi,
)


def _email_payload(collaborator_id, machine_id, **overrides):
    """Monta payload valido de Email.

    Args:
        collaborator_id: PK do colaborador dono do e-mail.
        machine_id: PK de maquina (nao usado por Email).
        **overrides: Campos que sobrescrevem os defaults.

    Returns:
        dict: Payload aceito por POST/PUT em /api/emails/.
    """
    payload = {
        'collaborator': collaborator_id,
        'email': 'new.email@jrc.com',
        'remark': 'Created by test',
        'email_creation': timezone.now().isoformat(),
        'until': None,
    }
    payload.update(overrides)
    return payload


def _cellphone_payload(collaborator_id, machine_id, **overrides):
    """Monta payload valido de Cellphone.

    Args:
        collaborator_id: PK do colaborador dono do celular.
        machine_id: PK de maquina (nao usado por Cellphone).
        **overrides: Campos que sobrescrevem os defaults.

    Returns:
        dict: Payload aceito por POST/PUT em /api/cellphones/.
    """
    payload = {
        'collaborator': collaborator_id,
        'model': 'Galaxy S23',
        'operacional_system': 'Android 14',
        'phone_number': '11988887777',
        'status': True,
        'approved': False,
        'have_password': True,
        'first_sinc': '2024-02-01',
        'device_id': 'DEV-002',
    }
    payload.update(overrides)
    return payload


def _wifi_payload(collaborator_id, machine_id, **overrides):
    """Monta payload valido de Wifi.

    Args:
        collaborator_id: PK do colaborador associado.
        machine_id: PK de maquina (nao usado por Wifi).
        **overrides: Campos que sobrescrevem os defaults.

    Returns:
        dict: Payload aceito por POST/PUT em /api/wifi/.
    """
    payload = {
        'collaborator': collaborator_id,
        'wifi_name': 'JRC-Guest',
        'protection': 'WPA3',
        'year': 2026,
        'january': True,
    }
    payload.update(overrides)
    return payload


def _antivirus_payload(collaborator_id, machine_id, **overrides):
    """Monta payload valido de AntiVirus.

    Args:
        collaborator_id: PK de colaborador (nao usado por AntiVirus).
        machine_id: PK da maquina associada.
        **overrides: Campos que sobrescrevem os defaults.

    Returns:
        dict: Payload aceito por POST/PUT em /api/antivirus/.
    """
    payload = {
        'machine': machine_id,
        'year': 2026,
        'january_updated': True,
        'january_check': True,
    }
    payload.update(overrides)
    return payload


def _server_payload(collaborator_id, machine_id, **overrides):
    """Monta payload valido de Server.

    Args:
        collaborator_id: PK de colaborador (nao usado por Server).
        machine_id: PK da maquina que funciona como servidor.
        **overrides: Campos que sobrescrevem os defaults.

    Returns:
        dict: Payload aceito por POST/PUT em /api/servers/.
    """
    payload = {
        'machine': machine_id,
        'have_backup': True,
        'backup_date': timezone.now().isoformat(),
    }
    payload.update(overrides)
    return payload


def _server_access_payload(collaborator_id, machine_id, **overrides):
    """Monta payload valido de ServerAccess.

    Args:
        collaborator_id: PK do colaborador com acesso.
        machine_id: PK de maquina (nao usado por ServerAccess).
        **overrides: Campos que sobrescrevem os defaults.

    Returns:
        dict: Payload aceito por POST/PUT em /api/server-access/.
    """
    payload = {
        'collaborator': collaborator_id,
        'level01': True,
        'level02': False,
    }
    payload.update(overrides)
    return payload


def _erp_access_payload(collaborator_id, machine_id, **overrides):
    """Monta payload valido de ServerErpAccess.

    Args:
        collaborator_id: PK do colaborador com acesso ERP.
        machine_id: PK de maquina (nao usado por ServerErpAccess).
        **overrides: Campos que sobrescrevem os defaults.

    Returns:
        dict: Payload aceito por POST/PUT em /api/erp-access/.
    """
    payload = {
        'collaborator': collaborator_id,
        'purchase': True,
        'sale': False,
        'production_control': False,
        'service': True,
    }
    payload.update(overrides)
    return payload


def _data_destroyed_payload(collaborator_id, machine_id, **overrides):
    """Monta payload valido de DataDestroyed.

    Args:
        collaborator_id: PK de colaborador (nao usado por DataDestroyed).
        machine_id: PK da maquina com dados destruidos.
        **overrides: Campos que sobrescrevem os defaults.

    Returns:
        dict: Payload aceito por POST/PUT em /api/data-destroyed/.
    """
    payload = {
        'machine': machine_id,
        'when_data_is_destroyed': timezone.now().isoformat(),
        'i_can_destroy_data': True,
    }
    payload.update(overrides)
    return payload


def _pen_drive_payload(collaborator_id, machine_id, **overrides):
    """Monta payload valido de PenDrive.

    Args:
        collaborator_id: PK do colaborador dono do pendrive.
        machine_id: PK de maquina (nao usado por PenDrive).
        **overrides: Campos que sobrescrevem os defaults.

    Returns:
        dict: Payload aceito por POST/PUT em /api/pen-drives/.
    """
    payload = {
        'collaborator': collaborator_id,
        'checked_date': timezone.now().isoformat(),
        'have_virus': False,
    }
    payload.update(overrides)
    return payload


DEPENDENT_SPECS = [
    {
        'id': 'emails',
        'endpoint': '/api/emails/',
        'model': Email,
        'fixture_name': 'email',
        'build_payload': _email_payload,
        'patch_field': 'remark',
        'patch_value': 'Patched remark',
        'filter_field': 'collaborator',
        'filter_attr': 'collaborator_id',
        'search_term': 'test.user@jrc.com',
        'search_field': 'email',
    },
    {
        'id': 'cellphones',
        'endpoint': '/api/cellphones/',
        'model': Cellphone,
        'fixture_name': 'cellphone',
        'build_payload': _cellphone_payload,
        'patch_field': 'model',
        'patch_value': 'Pixel 8',
        'filter_field': 'collaborator',
        'filter_attr': 'collaborator_id',
        'search_term': '11999990000',
        'search_field': 'phone_number',
    },
    {
        'id': 'wifi',
        'endpoint': '/api/wifi/',
        'model': Wifi,
        'fixture_name': 'wifi',
        'build_payload': _wifi_payload,
        'patch_field': 'wifi_name',
        'patch_value': 'JRC-Updated',
        'filter_field': 'year',
        'filter_attr': 'year',
        'search_term': 'JRC-Corp',
        'search_field': 'wifi_name',
    },
    {
        'id': 'antivirus',
        'endpoint': '/api/antivirus/',
        'model': AntiVirus,
        'fixture_name': 'antivirus',
        'build_payload': _antivirus_payload,
        'patch_field': 'february_check',
        'patch_value': True,
        'filter_field': 'machine',
        'filter_attr': 'machine_id',
        'search_term': None,
        'search_field': None,
    },
    {
        'id': 'servers',
        'endpoint': '/api/servers/',
        'model': Server,
        'fixture_name': 'server',
        'build_payload': _server_payload,
        'patch_field': 'have_backup',
        'patch_value': False,
        'filter_field': 'have_backup',
        'filter_attr': 'have_backup',
        'search_term': None,
        'search_field': None,
    },
    {
        'id': 'server-access',
        'endpoint': '/api/server-access/',
        'model': ServerAccess,
        'fixture_name': 'server_access',
        'build_payload': _server_access_payload,
        'patch_field': 'level02',
        'patch_value': True,
        'filter_field': 'collaborator',
        'filter_attr': 'collaborator_id',
        'search_term': None,
        'search_field': None,
    },
    {
        'id': 'erp-access',
        'endpoint': '/api/erp-access/',
        'model': ServerErpAccess,
        'fixture_name': 'erp_access',
        'build_payload': _erp_access_payload,
        'patch_field': 'service',
        'patch_value': False,
        'filter_field': 'collaborator',
        'filter_attr': 'collaborator_id',
        'search_term': None,
        'search_field': None,
    },
    {
        'id': 'data-destroyed',
        'endpoint': '/api/data-destroyed/',
        'model': DataDestroyed,
        'fixture_name': 'data_destroyed',
        'build_payload': _data_destroyed_payload,
        'patch_field': 'i_can_destroy_data',
        'patch_value': False,
        'filter_field': 'machine',
        'filter_attr': 'machine_id',
        'search_term': None,
        'search_field': None,
    },
    {
        'id': 'pen-drives',
        'endpoint': '/api/pen-drives/',
        'model': PenDrive,
        'fixture_name': 'pen_drive',
        'build_payload': _pen_drive_payload,
        'patch_field': 'have_virus',
        'patch_value': True,
        'filter_field': 'have_virus',
        'filter_attr': 'have_virus',
        'search_term': None,
        'search_field': None,
    },
]

SPEC_PARAMS = [
    pytest.param(spec, id=spec['id']) for spec in DEPENDENT_SPECS
]


def _expected_fields(model):
    """Retorna o conjunto de campos concretos do modelo.

    Args:
        model: Classe de modelo Django.

    Returns:
        set[str]: Nomes dos campos concretos expostos pelo serializer.
    """
    return {field.name for field in model._meta.concrete_fields}


def _create_other_parent(kind, suffix='other'):
    """Cria um colaborador ou maquina extra para testes de filtro.

    Args:
        kind: 'collaborator' ou 'machine'.
        suffix: Sufixo unico para campos unicos.

    Returns:
        Collaborator | Machine: Registro criado.
    """
    if kind == 'collaborator':
        return Collaborator.objects.create(
            full_name=f'Other User {suffix}',
            domain_user=f'other.{suffix}',
            status=True,
            date_hired=timezone.now().date(),
            fired=False,
            office='TI',
        )
    return Machine.objects.create(
        hostname=f'PC-OTHER-{suffix}',
        model='Dell Other',
        type='desktop',
        service_tag=f'OTH{suffix}',
        operacional_system='Windows 11',
        ram_memory='8GB',
        disk_memory='256GB',
        ip=f'192.168.99.{len(suffix) + 10}',
        mac_address='AA:BB:CC:DD:EE:02',
        administrator='TI',
        cod_jdb='JDBO01',
        date_purchase=timezone.now().date(),
        crypto_disk=False,
    )


def _other_payload_for_filter(spec, fixture, collaborator, machine):
    """Monta payload com o valor de filtro diferente do registro fixture.

    Args:
        spec: Dicionario de especificacao da entidade.
        fixture: Instancia criada pela fixture do teste.
        collaborator: Colaborador base para FKs.
        machine: Maquina base para FKs.

    Returns:
        dict: Payload da segunda entidade, com filtro distinto.
    """
    build = spec['build_payload']
    field = spec['filter_field']
    if field == 'collaborator':
        other = _create_other_parent('collaborator')
        return build(other.id, machine.id)
    if field == 'machine':
        other = _create_other_parent('machine')
        return build(collaborator.id, other.id)
    current = getattr(fixture, spec['filter_attr'])
    if isinstance(current, bool):
        return build(collaborator.id, machine.id, **{field: not current})
    return build(collaborator.id, machine.id, **{field: current + 1})


@pytest.mark.django_db
@pytest.mark.parametrize('spec', SPEC_PARAMS)
class TestDependentEntitiesContract:
    """Contrato HTTP comum as 9 entidades dependentes."""

    def test_list_returns_paginated_envelope_and_fields(
        self, api_client, request, spec
    ):
        """Listagem retorna envelope DRF e os campos do modelo.

        Args:
            api_client: Cliente autenticado.
            request: Objeto de requisicao do pytest para obter fixtures.
            spec: Especificacao da entidade.
        """
        request.getfixturevalue(spec['fixture_name'])
        response = api_client.get(spec['endpoint'])
        assert response.status_code == 200
        assert set(response.data.keys()) == {
            'count', 'next', 'previous', 'results'
        }
        assert response.data['count'] == 1
        item = response.data['results'][0]
        assert set(item.keys()) == _expected_fields(spec['model'])

    def test_create_returns_201_and_persists(
        self, api_client, collaborator, machine, spec
    ):
        """POST cria registro e devolve 201 com campos do modelo.

        Args:
            api_client: Cliente autenticado.
            collaborator: Colaborador base para FK.
            machine: Maquina base para FK.
            spec: Especificacao da entidade.
        """
        payload = spec['build_payload'](collaborator.id, machine.id)
        response = api_client.post(spec['endpoint'], payload, format='json')
        assert response.status_code == 201
        assert spec['model'].objects.count() == 1
        assert set(response.data.keys()) == _expected_fields(spec['model'])
        assert response.data['id'] is not None

    def test_retrieve_returns_record(self, api_client, request, spec):
        """GET detail retorna o registro pelo id.

        Args:
            api_client: Cliente autenticado.
            request: Objeto de requisicao do pytest.
            spec: Especificacao da entidade.
        """
        instance = request.getfixturevalue(spec['fixture_name'])
        response = api_client.get(f"{spec['endpoint']}{instance.id}/")
        assert response.status_code == 200
        assert response.data['id'] == instance.id

    def test_put_updates_record(self, api_client, collaborator, machine, spec):
        """PUT atualiza o registro com payload completo.

        Args:
            api_client: Cliente autenticado.
            collaborator: Colaborador base para FK.
            machine: Maquina base para FK.
            spec: Especificacao da entidade.
        """
        created = api_client.post(
            spec['endpoint'],
            spec['build_payload'](collaborator.id, machine.id),
            format='json',
        ).data
        payload = spec['build_payload'](
            collaborator.id,
            machine.id,
            **{spec['patch_field']: spec['patch_value']},
        )
        response = api_client.put(
            f"{spec['endpoint']}{created['id']}/", payload, format='json'
        )
        assert response.status_code == 200
        assert response.data[spec['patch_field']] == spec['patch_value']
        saved = spec['model'].objects.get(pk=created['id'])
        assert getattr(saved, spec['patch_field']) == spec['patch_value']

    def test_patch_updates_single_field(self, api_client, request, spec):
        """PATCH altera apenas o campo enviado.

        Args:
            api_client: Cliente autenticado.
            request: Objeto de requisicao do pytest.
            spec: Especificacao da entidade.
        """
        instance = request.getfixturevalue(spec['fixture_name'])
        response = api_client.patch(
            f"{spec['endpoint']}{instance.id}/",
            {spec['patch_field']: spec['patch_value']},
            format='json',
        )
        assert response.status_code == 200
        instance.refresh_from_db()
        assert getattr(instance, spec['patch_field']) == spec['patch_value']

    def test_delete_is_soft_delete(self, api_client, request, spec):
        """DELETE marca deleted_at e remove o registro das queries padrao.

        Args:
            api_client: Cliente autenticado.
            request: Objeto de requisicao do pytest.
            spec: Especificacao da entidade.
        """
        instance = request.getfixturevalue(spec['fixture_name'])
        response = api_client.delete(f"{spec['endpoint']}{instance.id}/")
        assert response.status_code == 204
        instance.refresh_from_db()
        assert instance.deleted_at is not None
        assert spec['model'].objects.filter(pk=instance.pk).count() == 0
        assert spec['model'].all_objects.filter(pk=instance.pk).count() == 1
        detail = api_client.get(f"{spec['endpoint']}{instance.id}/")
        assert detail.status_code == 404
        listing = api_client.get(spec['endpoint'])
        assert listing.data['count'] == 0

    def test_filter_excludes_non_matching_record(
        self, api_client, request, collaborator, machine, spec
    ):
        """Filtro aceito retorna apenas o registro com o valor filtrado.

        Args:
            api_client: Cliente autenticado.
            request: Objeto de requisicao do pytest.
            collaborator: Colaborador base para FK.
            machine: Maquina base para FK.
            spec: Especificacao da entidade.
        """
        instance = request.getfixturevalue(spec['fixture_name'])
        other_payload = _other_payload_for_filter(
            spec, instance, collaborator, machine
        )
        other_response = api_client.post(
            spec['endpoint'], other_payload, format='json'
        )
        assert other_response.status_code == 201
        value = getattr(instance, spec['filter_attr'])
        response = api_client.get(
            spec['endpoint'], {spec['filter_field']: value}
        )
        assert response.status_code == 200
        assert response.data['count'] == 1
        assert response.data['results'][0]['id'] == instance.id

    def test_search_when_supported(self, api_client, request, spec):
        """Busca textual retorna o registro quando o recurso suporta search.

        Args:
            api_client: Cliente autenticado.
            request: Objeto de requisicao do pytest.
            spec: Especificacao da entidade.
        """
        if not spec['search_term']:
            pytest.skip('Recurso sem search_fields')
        instance = request.getfixturevalue(spec['fixture_name'])
        response = api_client.get(
            spec['endpoint'], {'search': spec['search_term']}
        )
        assert response.status_code == 200
        assert response.data['count'] == 1
        assert response.data['results'][0]['id'] == instance.id

    def test_unauthenticated_returns_401(self, unauthenticated_client, spec):
        """Listagem sem token retorna 401.

        Args:
            unauthenticated_client: Cliente sem autenticacao.
            spec: Especificacao da entidade.
        """
        response = unauthenticated_client.get(spec['endpoint'])
        assert response.status_code == 401
