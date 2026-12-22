"""Integrantes activos; los identificadores antiguos se conservan en la BD."""

ROLES_POR_USUARIO = {
    'kaiser': 'programador',
    'kano': 'musico',
    'ruoye': 'dibujante',
    'vicho': 'hibrido',
    'walalan': 'escritor',
    'lea': 'beta_tester',
    'firitoz': 'programador',
    'yurishin': 'dibujante',
    'bentron': 'escritor',
}

AVENTUREROS = frozenset(ROLES_POR_USUARIO)
