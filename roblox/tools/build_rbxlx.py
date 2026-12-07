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


def service(cls: str, inner: str = "", props: str = "") -> str:
    return f'<Item class="{cls}" referent="{next(ref)}"><Properties><string name="Name">{cls}</string>{props}</Properties>{inner}</Item>'


xml = (
    '<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" '
    'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" '
    'xsi:noNamespaceSchemaLocation="http://www.roblox.com/roblox.xsd" version="4">'
    + service("Workspace")
    # Technology 4 = Future (éclairage le plus réaliste)
    + service("Lighting", props='<token name="Technology">4</token>')
    + service("ReplicatedStorage")
    + service("ServerScriptService", script("Script", "AisamWorld", "src/server/AisamWorld.server.luau"))
    + service("StarterPlayer", service("StarterPlayerScripts", script("LocalScript", "AisamClient", "src/client/AisamClient.client.luau")))
    + "</roblox>"
)
out = ROOT / "AISAM.rbxlx"
out.write_text(xml, encoding="utf-8")
print("écrit", out, len(xml), "octets")
