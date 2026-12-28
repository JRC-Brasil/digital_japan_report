"""Fixtures compartilhadas para testes do backend.

Fornece api_client autenticado e factories para
as 3 entidades principais (Collaborator, Machine, Software).
"""
from datetime import timedelta

import pytest
from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.test import APIClient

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
    Software,
    Wifi,
)


@pytest.fixture
def user(db):
    """Cria usuario de teste.

    Returns:
        User: Usuario com username='testuser' e password='testpass123'.
    """
    return User.objects.create_user(
        username='testuser',
        email='test@jrc.com',
        password='testpass123',
    )


@pytest.fixture
def admin_user(db):
    """Cria usuario admin de teste.

    Returns:
        User: Superusuario com username='admin' e password='admin123'.
    """
    return User.objects.create_superuser(
        username='admin',
        email='admin@jrc.com',
        password='admin123',
    )


@pytest.fixture
def api_client(user):
    """Cria APIClient autenticado com usuario de teste.

    Args:
        user: Fixture de usuario de teste.

    Returns:
        APIClient: Cliente autenticado via force_authenticate.
    """
    client = APIClient()
    client.force_authenticate(user=user)
    return client


@pytest.fixture
def unauthenticated_client():
    """Cria APIClient sem autenticacao.

    Returns:
        APIClient: Cliente nao autenticado.
    """
    return APIClient()


@pytest.fixture
def collaborator(db):
    """Cria colaborador de teste.

    Returns:
        Collaborator: Colaborador ativo com dados minimos.
    """
    return Collaborator.objects.create(
        full_name='Test User',
        domain_user='test.user',
        status=True,
        perm_acess_internet=True,
        date_hired=timezone.now().date(),
        fired=False,
        office='TI',
    )


@pytest.fixture
def machine(db):
    """Cria maquina de teste.

    Returns:
        Machine: Maquina com dados minimos e criptografia parcial.
    """
    return Machine.objects.create(
        hostname='PC-TEST-001',
        model='Dell Test',
        type='notebook',
        service_tag='TST0001',
        operacional_system='Windows 11',
        ram_memory='16GB',
        disk_memory='512GB',
        ip='192.168.99.1',
        mac_address='FF:FF:FF:FF:FF:01',
        administrator='Test Admin',
        cod_jdb='JDBT01',
        date_purchase=timezone.now().date(),
        crypto_disk=True,
        crypto_usb=False,
        crypto_memory_card=False,
    )


@pytest.fixture
def software(db):
    """Cria software de teste.

    Returns:
        Software: Licenca de software com dados minimos.
    """
    return Software.objects.create(
        software_name='Test Software',
        key='XXXXX-TEST-KEY',
        quantity=10,
        type_licence='subscription',
        quantity_purchase=10,
        last_purchase_date=timezone.now().date(),
        on_use=5,
        departament='TI',
        expires_at=(timezone.now() + timedelta(days=365)).date(),
    )


@pytest.fixture
def admin_api_client(admin_user):
    """Cria APIClient autenticado com usuario superusuario.

    Args:
        admin_user: Fixture de superusuario de teste.

    Returns:
        APIClient: Cliente autenticado como admin via force_authenticate.
    """
    client = APIClient()
    client.force_authenticate(user=admin_user)
    return client


@pytest.fixture
def email(collaborator):
    """Cria e-mail corporativo vinculado ao colaborador de teste.

    Args:
        collaborator: Fixture de colaborador.

    Returns:
        Email: Registro de e-mail com data de criacao preenchida.
    """
    return Email.objects.create(
        collaborator=collaborator,
        email='test.user@jrc.com',
        remark='Test remark',
        email_creation=timezone.now(),
    )


@pytest.fixture
def cellphone(collaborator):
    """Cria celular corporativo vinculado ao colaborador de teste.

    Args:
        collaborator: Fixture de colaborador.

    Returns:
        Cellphone: Registro de celular com dados minimos.
    """
    return Cellphone.objects.create(
        collaborator=collaborator,
        model='iPhone 13',
        operacional_system='iOS 16',
        phone_number='11999990000',
        status=True,
        approved=True,
        have_password=True,
        first_sinc='2024-01-01',
        device_id='DEV-001',
    )


@pytest.fixture
def wifi(collaborator):
    """Cria registro mensal de WiFi vinculado ao colaborador de teste.

    Args:
        collaborator: Fixture de colaborador.

    Returns:
        Wifi: Registro de WiFi do ano corrente.
    """
    return Wifi.objects.create(
        collaborator=collaborator,
        wifi_name='JRC-Corp',
        protection='WPA2',
        year=2026,
        january=True,
    )


@pytest.fixture
def antivirus(machine):
    """Cria registro mensal de antivirus vinculado a maquina de teste.

    Args:
        machine: Fixture de maquina.

    Returns:
        AntiVirus: Registro de antivirus do ano corrente.
    """
    return AntiVirus.objects.create(
        machine=machine,
        year=timezone.now().year,
        january_updated=True,
        january_check=True,
    )


@pytest.fixture
def server(machine):
    """Cria registro de servidor/backup vinculado a maquina de teste.

    Args:
        machine: Fixture de maquina.

    Returns:
        Server: Registro de servidor com backup configurado.
    """
    return Server.objects.create(
        machine=machine,
        have_backup=True,
        backup_date=timezone.now(),
    )


@pytest.fixture
def server_access(collaborator):
    """Cria registro de acesso a servidor vinculado ao colaborador.

    Args:
        collaborator: Fixture de colaborador.

    Returns:
        ServerAccess: Registro com nivel 1 de acesso ativo.
    """
    return ServerAccess.objects.create(
        collaborator=collaborator,
        level01=True,
    )


@pytest.fixture
def erp_access(collaborator):
    """Cria registro de acesso ao ERP vinculado ao colaborador.

    Args:
        collaborator: Fixture de colaborador.

    Returns:
        ServerErpAccess: Registro com modulos de compra, venda e servico ativos.
    """
    return ServerErpAccess.objects.create(
        collaborator=collaborator,
        purchase=True,
        sale=True,
        production_control=False,
        service=True,
    )


@pytest.fixture
def data_destroyed(machine):
    """Cria registro de destruicao de dados vinculado a maquina.

    Args:
        machine: Fixture de maquina.

    Returns:
        DataDestroyed: Registro com autorizacao de destruicao ativa.
    """
    return DataDestroyed.objects.create(
        machine=machine,
        when_data_is_destroyed=timezone.now(),
        i_can_destroy_data=True,
    )


@pytest.fixture
def pen_drive(collaborator):
    """Cria registro de verificacao de pendrive vinculado ao colaborador.

    Args:
        collaborator: Fixture de colaborador.

    Returns:
        PenDrive: Registro verificado sem virus.
    """
    return PenDrive.objects.create(
        collaborator=collaborator,
        checked_date=timezone.now(),
        have_virus=False,
    )
