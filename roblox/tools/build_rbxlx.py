#!/usr/bin/env python3
"""Assemble AISAM.rbxlx (fichier de jeu Roblox Studio) à partir des scripts Luau de roblox/src."""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
ref = iter(f"RBX{i:04d}" for i in range(1, 10000))


def script(cls: str, name: str, path: str) -> str:
    src = (ROOT / path).read_text(encoding="utf-8")
    assert "]]>" not in src
    return (
        f'<Item class="{cls}" referent="{next(ref)}"><Properties>'
        f'<string name="Name">{name}</string><bool name="Disabled">false</bool>'
        f'<ProtectedString name="Source"><![CDATA[{src}]]></ProtectedString>'
        "</Properties></Item>"
    )


MAT = {"Grass": 1280, "Neon": 288, "Wood": 512, "Marble": 784, "Fabric": 1312}


def part(name: str, pos, size, color, mat="SmoothPlastic", inner="", shape=1, rot_z90=False) -> str:
    """Pièce ancrée visible et modifiable dans Studio (mode édition)."""
    r, g, b = color
    rot = (0, -1, 0, 1, 0, 0, 0, 0, 1) if rot_z90 else (1, 0, 0, 0, 1, 0, 0, 0, 1)
    rk = ("R00", "R01", "R02", "R10", "R11", "R12", "R20", "R21", "R22")
    cf = "".join(f"<{k}>{v}</{k}>" for k, v in zip(("X", "Y", "Z"), pos)) + "".join(f"<{k}>{v}</{k}>" for k, v in zip(rk, rot))
    return (
        f'<Item class="Part" referent="{next(ref)}"><Properties>'
        f'<string name="Name">{name}</string><bool name="Anchored">true</bool>'
        f'<CoordinateFrame name="CFrame">{cf}</CoordinateFrame>'
        f'<Color3uint8 name="Color3uint8">{0xFF000000 | (r << 16) | (g << 8) | b}</Color3uint8>'
        f'<token name="Material">{MAT.get(mat, 272)}</token>'
        f'<Vector3 name="size"><X>{size[0]}</X><Y>{size[1]}</Y><Z>{size[2]}</Z></Vector3>'
        f'<token name="shape">{shape}</token>'
        '<token name="TopSurface">0</token><token name="BottomSurface">0</token>'
        f"</Properties>{inner}</Item>"
    )


def folder(name: str, inner: str) -> str:
    return f'<Item class="Folder" referent="{next(ref)}"><Properties><string name="Name">{name}</string></Properties>{inner}</Item>'


# Zone Loisirs (ouest du palais) : à remplir dans Studio
LOISIRS = folder(
    "Loisirs",
    part("Terrain de loisirs", (-420, 0.25, 0), (180, 0.5, 180), (96, 170, 80), "Grass")
    + part("Panneau", (-420, 5, 85), (10, 10, 1), (120, 80, 50), "Wood")
    + part("Trampoline", (-400, 1, 40), (1, 16, 16), (255, 90, 190), "Neon", shape=2, rot_z90=True,
           inner=script("Script", "Trampoline", "src/loisirs/Trampoline.server.luau")),
)


def service(cls: str, inner: str = "", props: str = "") -> str:
    return f'<Item class="{cls}" referent="{next(ref)}"><Properties><string name="Name">{cls}</string>{props}</Properties>{inner}</Item>'


xml = (
    '<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" '
    'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" '
    'xsi:noNamespaceSchemaLocation="http://www.roblox.com/roblox.xsd" version="4">'
    + service("Workspace", LOISIRS)
    + service("ReplicatedFirst", script("LocalScript", "AisamChargement", "src/first/AisamChargement.client.luau"))
    # Technology 4 = Future (éclairage le plus réaliste)
    + service("Lighting", props='<token name="Technology">4</token>')
    + service("ReplicatedStorage")
    + service("ServerScriptService", script("Script", "AisamWorld", "src/server/AisamWorld.server.luau") + script("Script", "RoyalTalon", "src/server/RoyalTalon.server.luau"))
    + service("StarterPlayer", service("StarterPlayerScripts", script("LocalScript", "AisamClient", "src/client/AisamClient.client.luau") + script("LocalScript", "RoyalTalonClient", "src/client/RoyalTalon.client.luau")))
    + "</roblox>"
)
out = ROOT / "AISAM.rbxlx"
out.write_text(xml, encoding="utf-8")
print("écrit", out, len(xml), "octets")
