"""Testes transversais de contrato da API do app core.

Cobre paginacao DRF, busca, ordenacao, filtros, validacao/erros,
soft delete, constraints de banco, N+1 e autenticacao dos 12 recursos.
Todos os testes caracterizam o estado atual sem alterar producao.
"""
from datetime import timedelta

import pytest
from django.db import IntegrityError, transaction
from django.db.models import ProtectedError
from django.test.utils import CaptureQueriesContext
from django.db import connection
from django.utils import timezone

from core.models import (
    AntiVirus,
    Cellphone,
    Collaborator,
    CollaboratorMachine,
    CollaboratorSoftware,
    Email,
    Machine,
    Software,
)


def _create_collaborator(index, **overrides):
    """Cria colaborador com nome e dominio unicos por indice.

    Args:
        index: Numero usado para gerar campos unicos.
        **overrides: Campos que sobrescrevem os defaults.

    Returns:
        Collaborator: Instancia criada.
    """
    data = {
        'full_name': f'Collaborator {index:03d}',
        'domain_user': f'collab.{index:03d}',
        'status': True,
        'date_hired': timezone.now().date(),
        'fired': False,
        'office': 'TI',
    }
    data.update(overrides)
    return Collaborator.objects.create(**data)


def _create_machine(index, **overrides):
    """Cria maquina com campos unicos por indice.

    Args:
        index: Numero usado para gerar service_tag, IP e MAC unicos.
        **overrides: Campos que sobrescrevem os defaults.

    Returns:
        Machine: Instancia criada.
    """
    data = {
        'hostname': f'PC-{index:03d}',
        'model': f'Dell Model {index:03d}',
        'type': 'desktop',
        'service_tag': f'ST{index:05d}',
        'operacional_system': 'Windows 11',
        'ram_memory': '16GB',
        'disk_memory': '512GB',
        'ip': f'10.0.0.{index}',
        'mac_address': f'AA:BB:CC:DD:EE:{index:02X}',
        'administrator': 'TI',
        'cod_jdb': f'JDB{index:03d}',
        'date_purchase': timezone.now().date(),
        'crypto_disk': False,
        'crypto_usb': False,
        'crypto_memory_card': False,
    }
    data.update(overrides)
    return Machine.objects.create(**data)


def _create_software(index, **overrides):
    """Cria software com nome e chave unicos por indice.

    Args:
        index: Numero usado para gerar campos.
        **overrides: Campos que sobrescrevem os defaults.

    Returns:
        Software: Instancia criada.
    """
    data = {
        'software_name': f'Software {index:03d}',
        'key': f'KEY-{index:03d}',
        'quantity': 5,
        'type_licence': 'subscription',
        'quantity_purchase': 5,
        'last_purchase_date': timezone.now().date(),
        'on_use': 2,
        'departament': 'TI',
        'expires_at': (timezone.now() + timedelta(days=365)).date(),
    }
    data.update(overrides)
    return Software.objects.create(**data)


ALL_RESOURCE_ENDPOINTS = [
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


@pytest.mark.django_db
class TestPaginationContract:
    """Contrato de paginacao DRF (PageNumberPagination)."""

    def test_collaborators_paginate_at_20_items(self, api_client):
        """Lista quebra em paginas de 20 com links next/previous.

        Args:
            api_client: Cliente autenticado.
        """
        for index in range(1, 26):
            _create_collaborator(index)
        page1 = api_client.get('/api/collaborators/')
        assert page1.status_code == 200
        assert page1.data['count'] == 25
        assert len(page1.data['results']) == 20
        assert page1.data['previous'] is None
        assert page1.data['next'] is not None

        page2 = api_client.get('/api/collaborators/?page=2')
        assert page2.status_code == 200
        assert len(page2.data['results']) == 5
        assert page2.data['next'] is None
        assert page2.data['previous'] is not None

    @pytest.mark.parametrize('page', ['999', 'abc'])
    def test_invalid_page_returns_404(self, api_client, page):
        """Pagina fora do intervalo ou nao numerica retorna 404.

        Args:
            api_client: Cliente autenticado.
            page: Valor invalido do query param page.
        """
        _create_collaborator(1)
        response = api_client.get(f'/api/collaborators/?page={page}')
        assert response.status_code == 404
        assert 'detail' in response.data


@pytest.mark.django_db
class TestSearchAndOrderingContract:
    """Contrato de search e ordering dos recursos principais."""

    def test_collaborators_search_matches_name_or_domain_only(
        self, api_client
    ):
        """Search filtra por full_name ou domain_user.

        Args:
            api_client: Cliente autenticado.
        """
        first = _create_collaborator(1, full_name='Alice Tanaka')
        _create_collaborator(2, full_name='Bruno Suzuki', domain_user='bruno')
        by_name = api_client.get(
            '/api/collaborators/', {'search': 'Alice'}
        )
        assert by_name.status_code == 200
        assert by_name.data['count'] == 1
        assert by_name.data['results'][0]['id'] == first.id
        by_domain = api_client.get(
            '/api/collaborators/', {'search': 'bruno'}
        )
        assert by_domain.data['count'] == 1

    def test_machines_search_matches_hostname_model_tag_or_ip(
        self, api_client
    ):
        """Search de maquinas cobre hostname, model, service_tag e ip.

        Args:
            api_client: Cliente autenticado.
        """
        machine = _create_machine(1, hostname='PC-ALPHA')
        _create_machine(2, hostname='PC-BETA')
        for term in ('PC-ALPHA', 'Dell Model 001', 'ST00001', '10.0.0.1'):
            response = api_client.get('/api/machines/', {'search': term})
            assert response.status_code == 200
            assert response.data['count'] == 1
            assert response.data['results'][0]['id'] == machine.id

    def test_software_search_matches_name_or_key(self, api_client):
        """Search de software cobre software_name e key.

        Args:
            api_client: Cliente autenticado.
        """
        software = _create_software(1, software_name='Office 365')
        _create_software(2, software_name='AutoCAD', key='ACAD-KEY')
        by_name = api_client.get('/api/software/', {'search': 'Office'})
        assert by_name.data['count'] == 1
        assert by_name.data['results'][0]['id'] == software.id
        by_key = api_client.get('/api/software/', {'search': 'ACAD-KEY'})
        assert by_key.data['count'] == 1

    def test_collaborators_ordering(self, api_client):
        """Ordering por full_name aceita asc e desc.

        Args:
            api_client: Cliente autenticado.
        """
        _create_collaborator(1, full_name='Carlos Tanaka')
        _create_collaborator(2, full_name='Ana Suzuki')
        asc = api_client.get('/api/collaborators/?ordering=full_name')
        assert [item['name'] for item in asc.data['results']] == [
            'Ana Suzuki', 'Carlos Tanaka'
        ]
        desc = api_client.get('/api/collaborators/?ordering=-full_name')
        assert [item['name'] for item in desc.data['results']] == [
            'Carlos Tanaka', 'Ana Suzuki'
        ]

    def test_machines_ordering(self, api_client):
        """Ordering por model aceita asc e desc.

        Args:
            api_client: Cliente autenticado.
        """
        _create_machine(1, model='Zebra Model')
        _create_machine(2, model='Alpha Model')
        asc = api_client.get('/api/machines/?ordering=model')
        assert [item['model'] for item in asc.data['results']] == [
            'Alpha Model', 'Zebra Model'
        ]
        desc = api_client.get('/api/machines/?ordering=-model')
        assert [item['model'] for item in desc.data['results']] == [
            'Zebra Model', 'Alpha Model'
        ]

    def test_software_ordering(self, api_client):
        """Ordering por software_name aceita asc e desc.

        Args:
            api_client: Cliente autenticado.
        """
        _create_software(1, software_name='Zebra')
        _create_software(2, software_name='Alpha')
        asc = api_client.get('/api/software/?ordering=software_name')
        assert [item['software_name'] for item in asc.data['results']] == [
            'Alpha', 'Zebra'
        ]


@pytest.mark.django_db
class TestFiltersContract:
    """Contrato dos filtros declarados em core/filters.py."""

    def test_collaborator_filters(self, api_client):
        """Filtros status, fired, office e admin_privilege funcionam.

        Args:
            api_client: Cliente autenticado.
        """
        active = _create_collaborator(1, office='TI', admin_privilege=True)
        _create_collaborator(
            2, office='RH', status=False, fired=True,
            admin_privilege=False,
        )
        assert api_client.get(
            '/api/collaborators/?status=true'
        ).data['count'] == 1
        fired = api_client.get('/api/collaborators/?fired=true')
        assert fired.data['count'] == 1
        assert fired.data['results'][0]['id'] != active.id
        assert api_client.get(
            '/api/collaborators/?office=TI'
        ).data['count'] == 1
        assert api_client.get(
            '/api/collaborators/?admin_privilege=true'
        ).data['count'] == 1

    def test_machine_filters(self, api_client):
        """Filtros type, sold_out e crypto_disk funcionam.

        Args:
            api_client: Cliente autenticado.
        """
        _create_machine(1, type='desktop', crypto_disk=True)
        _create_machine(2, type='notebook', sold_out=True)
        assert api_client.get('/api/machines/?type=desktop').data['count'] == 1
        assert api_client.get('/api/machines/?sold_out=true').data['count'] == 1
        assert api_client.get(
            '/api/machines/?crypto_disk=true'
        ).data['count'] == 1

    def test_software_filters(self, api_client):
        """Filtros type_licence e departament funcionam.

        Args:
            api_client: Cliente autenticado.
        """
        _create_software(1, type_licence='subscription', departament='TI')
        _create_software(2, type_licence='perpetual', departament='RH')
        assert api_client.get(
            '/api/software/?type_licence=perpetual'
        ).data['count'] == 1
        assert api_client.get(
            '/api/software/?departament=TI'
        ).data['count'] == 1

    @pytest.mark.parametrize('endpoint,param,value', [
        ('/api/collaborators/', 'status', 'true'),
        ('/api/collaborators/', 'fired', 'false'),
        ('/api/collaborators/', 'office', 'TI'),
        ('/api/collaborators/', 'admin_privilege', 'false'),
        ('/api/machines/', 'type', 'desktop'),
        ('/api/machines/', 'sold_out', 'false'),
        ('/api/machines/', 'crypto_disk', 'false'),
        ('/api/software/', 'type_licence', 'subscription'),
        ('/api/software/', 'departament', 'TI'),
        ('/api/emails/', 'collaborator', '1'),
        ('/api/cellphones/', 'collaborator', '1'),
        ('/api/cellphones/', 'status', 'true'),
        ('/api/wifi/', 'collaborator', '1'),
        ('/api/wifi/', 'year', '2026'),
        ('/api/antivirus/', 'machine', '1'),
        ('/api/antivirus/', 'year', '2026'),
        ('/api/servers/', 'machine', '1'),
        ('/api/servers/', 'have_backup', 'true'),
        ('/api/server-access/', 'collaborator', '1'),
        ('/api/erp-access/', 'collaborator', '1'),
        ('/api/data-destroyed/', 'machine', '1'),
        ('/api/pen-drives/', 'collaborator', '1'),
        ('/api/pen-drives/', 'have_virus', 'false'),
    ])
    def test_every_declared_filter_is_accepted(
        self, api_client, collaborator, machine, endpoint, param, value
    ):
        """Cada filtro declarado responde 200 sem erro de validacao.

        Args:
            api_client: Cliente autenticado.
            collaborator: Colaborador existente para filtros de FK.
            machine: Maquina existente para filtros de FK.
            endpoint: Rota do recurso.
            param: Nome do query param.
            value: Valor valido para o filtro.
        """
        if param == 'collaborator':
            value = str(collaborator.id)
        elif param == 'machine':
            value = str(machine.id)
        response = api_client.get(endpoint, {param: value})
        assert response.status_code == 200
        assert set(response.data.keys()) == {
            'count', 'next', 'previous', 'results'
        }


@pytest.mark.django_db
class TestValidationAndErrorContract:
    """Contrato de status HTTP e formato de erros do DRF."""

    def test_collaborator_missing_required_fields_returns_400(
        self, api_client
    ):
        """POST vazio retorna 400 com chaves dos campos obrigatorios.

        Args:
            api_client: Cliente autenticado.
        """
        response = api_client.post('/api/collaborators/', {}, format='json')
        assert response.status_code == 400
        assert {'full_name', 'domain_user', 'date_hired', 'office'}.issubset(
            set(response.data.keys())
        )

    def test_collaborator_duplicate_unique_fields_returns_400(
        self, api_client, collaborator
    ):
        """Nomes e domain_user duplicados retornam 400 por campo.

        Args:
            api_client: Cliente autenticado.
            collaborator: Colaborador existente.
        """
        payload = {
            'full_name': collaborator.full_name,
            'domain_user': 'novo.user',
            'date_hired': '2026-01-01',
            'office': 'TI',
        }
        duplicate_name = api_client.post(
            '/api/collaborators/', payload, format='json'
        )
        assert duplicate_name.status_code == 400
        assert 'full_name' in duplicate_name.data

        payload['full_name'] = 'Novo Nome'
        payload['domain_user'] = collaborator.domain_user
        duplicate_domain = api_client.post(
            '/api/collaborators/', payload, format='json'
        )
        assert duplicate_domain.status_code == 400
        assert 'domain_user' in duplicate_domain.data

    def test_machine_duplicate_unique_fields_returns_400(
        self, api_client, machine
    ):
        """service_tag, ip e mac_address duplicados retornam 400.

        Args:
            api_client: Cliente autenticado.
            machine: Maquina existente.
        """
        base = {
            'model': 'Dell Dup',
            'type': 'desktop',
            'service_tag': 'DUP0001',
            'operacional_system': 'Windows 11',
            'ram_memory': '8GB',
            'disk_memory': '256GB',
            'ip': '192.168.77.10',
            'mac_address': 'DD:DD:DD:DD:DD:01',
            'administrator': 'TI',
            'cod_jdb': 'JDUP1',
            'date_purchase': '2026-01-01',
        }
        cases = [
            ('service_tag', machine.service_tag),
            ('ip', machine.ip),
            ('mac_address', machine.mac_address),
        ]
        for field, value in cases:
            payload = dict(base)
            payload[field] = value
            response = api_client.post(
                '/api/machines/', payload, format='json'
            )
            assert response.status_code == 400
            assert field in response.data

    def test_invalid_date_format_returns_400(self, api_client):
        """Data com hora em DateField retorna 400 no campo.

        Args:
            api_client: Cliente autenticado.
        """
        response = api_client.post('/api/collaborators/', {
            'full_name': 'Bad Date',
            'domain_user': 'bad.date',
            'date_hired': '2026-01-01T10:00:00Z',
            'office': 'TI',
        }, format='json')
        assert response.status_code == 400
        assert 'date_hired' in response.data

    def test_software_missing_required_fields_returns_400(self, api_client):
        """POST de software sem campos obrigatorios retorna 400.

        Args:
            api_client: Cliente autenticado.
        """
        response = api_client.post('/api/software/', {}, format='json')
        assert response.status_code == 400
        assert {'key', 'type_licence', 'last_purchase_date',
                'departament'}.issubset(set(response.data.keys()))

    def test_not_found_and_method_not_allowed(self, api_client):
        """Recurso inexistente retorna 404 e verbo invalido retorna 405.

        Args:
            api_client: Cliente autenticado.
        """
        assert api_client.get('/api/collaborators/99999/').status_code == 404
        assert api_client.delete('/api/collaborators/99999/').status_code == 404
        assert api_client.post(
            '/api/collaborators/1/', {}, format='json'
        ).status_code == 405
        assert api_client.put(
            '/api/collaborators/', {}, format='json'
        ).status_code == 405

    @pytest.mark.parametrize('endpoint', ALL_RESOURCE_ENDPOINTS)
    def test_all_resources_require_authentication(
        self, unauthenticated_client, endpoint
    ):
        """Todos os 12 recursos retornam 401 sem token.

        Args:
            unauthenticated_client: Cliente sem autenticacao.
            endpoint: Rota do recurso.
        """
        response = unauthenticated_client.get(endpoint)
        assert response.status_code == 401


@pytest.mark.django_db
class TestSoftDeleteAndConstraintsContract:
    """Contrato de soft delete, FK PROTECT e unique constraints parciais."""

    def test_soft_deleted_collaborator_still_blocks_unique_fields(
        self, api_client, collaborator
    ):
        """Soft delete nao libera full_name/domain_user (unique global).

        Comportamento atual: o UniqueValidator do serializer consulta o
        manager padrao (filtra deleted_at IS NULL) e deixa passar; o banco
        rejeita com IntegrityError (500). O teste caracteriza esse estado.

        Args:
            api_client: Cliente autenticado.
            collaborator: Colaborador existente.
        """
        assert api_client.delete(
            f'/api/collaborators/{collaborator.id}/'
        ).status_code == 204
        with pytest.raises(IntegrityError):
            with transaction.atomic():
                api_client.post('/api/collaborators/', {
                    'full_name': collaborator.full_name,
                    'domain_user': 'reuse.user',
                    'date_hired': '2026-01-01',
                    'office': 'TI',
                }, format='json')

    def test_soft_deleted_collaborator_keeps_dependent_records(
        self, api_client, collaborator, email
    ):
        """Soft delete do colaborador nao remove e-mails dependentes.

        Args:
            api_client: Cliente autenticado.
            collaborator: Colaborador existente.
            email: E-mail vinculado ao colaborador.
        """
        assert api_client.delete(
            f'/api/collaborators/{collaborator.id}/'
        ).status_code == 204
        email.refresh_from_db()
        assert email.deleted_at is None
        listing = api_client.get('/api/emails/')
        assert listing.data['count'] == 1

    def test_fk_protect_blocks_physical_delete(self, collaborator, email):
        """DELETE fisico de colaborador com e-mail levanta ProtectedError.

        Args:
            collaborator: Colaborador existente.
            email: E-mail vinculado ao colaborador.
        """
        with pytest.raises(ProtectedError):
            collaborator.delete()

    def test_active_relation_unique_constraint_is_partial(
        self, collaborator, machine
    ):
        """Unicidade de vinculo N:N vale so para registros ativos.

        Args:
            collaborator: Colaborador existente.
            machine: Maquina existente.
        """
        link = CollaboratorMachine.objects.create(
            collaborator=collaborator, machine=machine
        )
        with pytest.raises(IntegrityError):
            with transaction.atomic():
                CollaboratorMachine.objects.create(
                    collaborator=collaborator, machine=machine
                )
        link.soft_delete()
        restored_link = CollaboratorMachine.objects.create(
            collaborator=collaborator, machine=machine
        )
        assert restored_link.deleted_at is None
        with pytest.raises(IntegrityError):
            with transaction.atomic():
                link.restore()

    def test_software_relation_partial_unique_constraint(
        self, collaborator, software
    ):
        """Unicidade de CollaboratorSoftware tambem e parcial.

        Args:
            collaborator: Colaborador existente.
            software: Software existente.
        """
        link = CollaboratorSoftware.objects.create(
            collaborator=collaborator, software=software
        )
        link.soft_delete()
        link2 = CollaboratorSoftware.objects.create(
            collaborator=collaborator, software=software
        )
        assert link2.deleted_at is None
        with pytest.raises(IntegrityError):
            with transaction.atomic():
                CollaboratorSoftware.objects.create(
                    collaborator=collaborator, software=software
                )

    def test_restore_clears_deleted_at(self, email):
        """restore() limpa deleted_at do registro.

        Args:
            email: E-mail existente.
        """
        email.soft_delete()
        assert Email.all_objects.get(pk=email.pk).deleted_at is not None
        email.restore()
        email.refresh_from_db()
        assert email.deleted_at is None


@pytest.mark.django_db
class TestQueryCountContract:
    """Contrato de ausencia de N+1 nos endpoints de listagem."""

    def test_machines_list_query_count_does_not_grow_with_rows(
        self, api_client, collaborator
    ):
        """Quantidade de queries nao cresce ao adicionar mais maquinas.

        Args:
            api_client: Cliente autenticado.
            collaborator: Colaborador existente.
        """
        first = _create_machine(1)
        CollaboratorMachine.objects.create(
            collaborator=collaborator, machine=first
        )
        AntiVirus.objects.create(machine=first, year=2026)
        with CaptureQueriesContext(connection) as one_ctx:
            api_client.get('/api/machines/')
        for index in range(2, 6):
            machine = _create_machine(index)
            CollaboratorMachine.objects.create(
                collaborator=collaborator, machine=machine
            )
            AntiVirus.objects.create(machine=machine, year=2026)
        with CaptureQueriesContext(connection) as many_ctx:
            response = api_client.get('/api/machines/')
        assert response.data['count'] == 5
        assert len(many_ctx) == len(one_ctx)

    def test_collaborators_list_query_count_does_not_grow_with_rows(
        self, api_client, collaborator
    ):
        """Quantidade de queries nao cresce ao adicionar mais colaboradores.

        Args:
            api_client: Cliente autenticado.
            collaborator: Colaborador existente.
        """
        Email.objects.create(
            collaborator=collaborator,
            email='q@jrc.com',
            email_creation=timezone.now(),
        )
        Cellphone.objects.create(
            collaborator=collaborator,
            model='Phone',
            operacional_system='Android',
            phone_number='11999990000',
        )
        with CaptureQueriesContext(connection) as one_ctx:
            api_client.get('/api/collaborators/')
        for index in range(2, 6):
            other = _create_collaborator(index)
            Email.objects.create(
                collaborator=other,
                email=f'q{index}@jrc.com',
                email_creation=timezone.now(),
            )
            Cellphone.objects.create(
                collaborator=other,
                model='Phone',
                operacional_system='Android',
                phone_number=f'1199999000{index}',
            )
        with CaptureQueriesContext(connection) as many_ctx:
            response = api_client.get('/api/collaborators/')
        assert response.data['count'] == 5
        assert len(many_ctx) == len(one_ctx)
