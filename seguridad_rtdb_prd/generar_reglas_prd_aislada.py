"""Genera un borrador de reglas para la raíz del proyecto Firebase PRD."""
import json
from pathlib import Path

ROLES = ("ADMIN", "TECNICO", "TECNICO_TAREAS", "REGANTE", "PEON", "CARGADOR")
USERS = "lasala-users-v1"
ROLES_NODE = "lasala-roles-v1"
RIEGO_INVS = ("0A 0B 1A 1B 2A 2B 3A 3B 4A 4B 7A 7B 28 29 30 8 5 "
              "10A 10B 11A 11B 12 15 16 17 18 19 20 21 22 31 32 33 34 35 36 37 "
              "40 41 42 43 44 45 51 52 53 54 55 56").split()

# Circuitos con escritura mediada por las API del candidato PRD.
READ_ROLES = {
    "lasala-tareas-v1": ("ADMIN", "TECNICO", "TECNICO_TAREAS", "REGANTE", "PEON"),
    "lasala-riego-ejecutado-v1": ("ADMIN", "TECNICO", "TECNICO_TAREAS", "REGANTE", "PEON"),
    "lasala-config-infra-v1": ROLES,
    "lasala-config-riego-opciones-v1": ("ADMIN", "TECNICO", "TECNICO_TAREAS", "REGANTE", "PEON"),
    "lasala-qc-mediciones-v1": ("ADMIN", "TECNICO", "TECNICO_TAREAS", "CARGADOR"),
}


def build():
    account = f"root.child('{USERS}').child(auth.token.appUser)"
    role = f"root.child('{ROLES_NODE}').child(auth.token.appUser)"
    allowed = " || ".join(f"auth.token.role == '{r}'" for r in ROLES)
    active = (
        "auth != null && auth.token.appUser != null && auth.token.role != null"
        " && auth.token.viguerappEnv == 'prd'"
        f" && {account}.isString() && {account}.val().matches(/^[0-9a-fA-F]{{64}}$/)"
        f" && {role}.val() == auth.token.role && ({allowed})"
    )
    rules = {".read": False, ".write": False}
    rules[USERS] = {".read": False, ".write": False}
    rules[ROLES_NODE] = {".read": active, ".write": False}
    for node, roles in READ_ROLES.items():
        permitted = " || ".join(f"auth.token.role == '{r}'" for r in roles)
        rules[node] = {".read": f"({active}) && ({permitted})", ".write": False}
    # Las hojas y tareas consultan el plan. Las escrituras pasan por la API.
    rules["lasala-riego-v2-index"] = {".read": active, ".write": False}
    rules["lasala-riego-sync-v1"] = {".read": active, ".write": False}
    for module in ("fito", "especificos"):
        rules[f"lasala-{module}-v2-index"] = {".read": active, ".write": False}
        technical = " || ".join(f"auth.token.role == '{r}'" for r in ("ADMIN", "TECNICO", "TECNICO_TAREAS"))
        rules[f"lasala-{module}-v1"] = {".read": f"({active}) && ({technical})", ".write": False}
    rules["lasala-especificos-partida-v1"] = {".read": f"({active}) && ({technical})", ".write": False}
    for node in ("lasala-clima-v1", "lasala-clima-cuadros-v1", "lasala-propuestas-riego-v1"):
        rules[node] = {".read": f"({active}) && ({technical})", ".write": False}
    for node in ("lasala-clima-pantallas-live-v1", "lasala-clima-sala2-cuadro-live-v1",
                 "lasala-control-fotos-v1", "lasala-control-fotos-indice-v1",
                 "lasala-control-fotos-shards-index"):
        rules[node] = {".read": f"({active}) && ({technical})", ".write": False}
    rules["lasala-especificos-partida-v2-index"] = {".read": active, ".write": False}
    rules["lasala-mantenimiento-v1"] = {".read": active, ".write": False}
    for node in ("lasala-control-invernadero-v1", "lasala-conteo-tuta-v1"):
        rules[node] = {".read": f"({active}) && ({technical})", ".write": False}
    rules["lasala-trabajos-v1"] = {".read": f"({active}) && auth.token.role == 'ADMIN'", ".write": False}
    rules["lasala-partidas-v1"] = {".read": active, ".write": False}
    for node in ("lasala-presencia-v1", "lasala-indice-abonos-estado-v1",
                 "lasala-indice-abonos-orden-v1"):
        rules[node] = {".read": active, ".write": False}
    for node in ("lasala-injerto-asignacion-v1", "lasala-cargas-asignacion-v1",
                 "lasala-sala-en-vivo-manual-v1"):
        rules[node] = {".read": f"({active}) && ({technical})", ".write": False}
    for node in ("lasala-control-items-v1", "lasala-control-checks-v1"):
        rules[node] = {".read": f"({active}) && ({technical})", ".write": False}
    qc_roles = f"({technical}) || auth.token.role == 'CARGADOR'"
    rules["lasala-checks-v1"] = {".read": f"({active}) && ({qc_roles})", ".write": False}
    rules["lasala-control-pdfs-indice-v1"] = {".read": f"({active}) && ({qc_roles})", ".write": False}
    rules["lasala-control-pdfs-v1"] = {".read": f"({active}) && ({technical})", ".write": False}
    rules["lasala-control-items-v2-index"] = {".read": f"({active}) && ({qc_roles})", ".write": False}
    pattern = ("^(lasala-(riego|fito|especificos)-v2-(" + "|".join(RIEGO_INVS) +
               ")|lasala-especificos-partida-v2-b[0-9]{2})$")
    qc_technical = "$planNode.matches(/^lasala-control-items-v2-(tunel|carga|ubicacion)-q[0-9]{1,5}$/)"
    qc_carga = "$planNode.matches(/^lasala-control-items-v2-carga-q[0-9]{1,5}$/)"
    pdf_technical = "$planNode.matches(/^lasala-control-pdf-v1-(tunel|carga|carga_injerto|preinjerto_patron|preinjerto_variedad)-[0-9]{1,4}$/)"
    pdf_carga = "$planNode.matches(/^lasala-control-pdf-v1-(carga|carga_injerto)-[0-9]{1,4}$/)"
    legacy_photos = "$planNode.matches(/^lasala-control-fotos-v1-[0-9]{1,5}$/)"
    read = (f"($planNode.matches(/{pattern}/) && ({active})) || "
            f"(({active}) && (({qc_technical} && ({technical})) || "
            f"({qc_carga} && auth.token.role == 'CARGADOR') || "
            f"({pdf_technical} && ({technical})) || ({pdf_carga} && auth.token.role == 'CARGADOR') || "
            f"({legacy_photos} && ({technical}))))")
    rules["$planNode"] = {".read": read,
                          ".write": False}
    # Los nodos sin circuito revisado quedan cerrados por defecto.
    return {"rules": rules}


if __name__ == "__main__":
    destination = Path(__file__).with_name("reglas_prd_aislada.borrador.json")
    destination.write_text(json.dumps(build(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(destination.name)
