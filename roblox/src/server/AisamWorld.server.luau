-- AISAM pour Roblox — construit tout le monde au lancement du serveur :
-- palais impérial, jardins, ville avec portes (intérieurs), Royaume de Givre (château de glace,
-- lac gelé glissant, pingouins, traîneau à huskies, aurore boréale), saisons, pièces d'or,
-- équipements de vol (ailes, cape, jet-pack). Contenu original.
local Players = game:GetService("Players")
local RS = game:GetService("ReplicatedStorage")
local Lighting = game:GetService("Lighting")
local RunService = game:GetService("RunService")
local CollectionService = game:GetService("CollectionService")
local Terrain = workspace.Terrain

local WORLD = Instance.new("Folder")
WORLD.Name = "AISAM"
WORLD.Parent = workspace

----------------------------------------------------------------------------------------------
-- outils
----------------------------------------------------------------------------------------------
local function part(parent: Instance, props: { [string]: any }): BasePart
	local p = Instance.new(props.Class or "Part") :: BasePart
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	if props.Shape then
		(p :: Part).Shape = props.Shape
	end
	for k, v in pairs(props) do
		if k ~= "Class" and k ~= "Shape" then
			(p :: any)[k] = v
		end
	end
	p.Parent = parent
	return p
end

local function folder(name: string, parent: Instance?): Folder
	local f = Instance.new("Folder")
	f.Name = name
	f.Parent = parent or WORLD
	return f
end

-- cylindre vertical (Roblox oriente les cylindres sur l'axe X)
local function column(parent: Instance, pos: Vector3, height: number, radius: number, props: { [string]: any }?): BasePart
	local t: { [string]: any } = {
		Shape = Enum.PartType.Cylinder,
		Size = Vector3.new(height, radius * 2, radius * 2),
		CFrame = CFrame.new(pos) * CFrame.Angles(0, 0, math.rad(90)),
	}
	for k, v in pairs(props or {}) do
		t[k] = v
	end
	return part(parent, t)
end

local GOLD = Color3.fromRGB(214, 178, 90)
local MARBLE = Color3.fromRGB(244, 242, 236)
local ICE = Color3.fromRGB(170, 220, 255)

----------------------------------------------------------------------------------------------
-- événements réseau
----------------------------------------------------------------------------------------------
local remotes = Instance.new("Folder")
remotes.Name = "AisamRemotes"
remotes.Parent = RS
local function remote(name: string): RemoteEvent
	local r = Instance.new("RemoteEvent")
	r.Name = name
	r.Parent = remotes
	return r
end
local GearEvent = remote("Gear")
local SeasonEvent = remote("NextSeason")
local TeleportEvent = remote("Teleport")
local ToastEvent = remote("Toast")

local seasonValue = Instance.new("StringValue")
seasonValue.Name = "Season"
seasonValue.Value = "ete"
seasonValue.Parent = RS

local function toast(player: Player, text: string)
	ToastEvent:FireClient(player, text)
end

----------------------------------------------------------------------------------------------
-- lumière réaliste
----------------------------------------------------------------------------------------------
Lighting.ClockTime = 14.5
Lighting.Brightness = 3
Lighting.GlobalShadows = true
Lighting.EnvironmentDiffuseScale = 1
Lighting.EnvironmentSpecularScale = 1
Lighting.OutdoorAmbient = Color3.fromRGB(128, 132, 140)
local atm = Instance.new("Atmosphere")
atm.Density = 0.28
atm.Haze = 1.2
atm.Glare = 0.4
atm.Color = Color3.fromRGB(199, 214, 232)
atm.Decay = Color3.fromRGB(106, 120, 140)
atm.Parent = Lighting
local bloom = Instance.new("BloomEffect")
bloom.Intensity = 0.6
bloom.Size = 30
bloom.Threshold = 1.6
bloom.Parent = Lighting
local rays = Instance.new("SunRaysEffect")
rays.Intensity = 0.08
rays.Spread = 0.6
rays.Parent = Lighting
local cc = Instance.new("ColorCorrectionEffect")
cc.Saturation = 0.12
cc.Contrast = 0.08
cc.Parent = Lighting
Lighting.ShadowSoftness = 0.15
Lighting.ExposureCompensation = 0.1
local dof = Instance.new("DepthOfFieldEffect")
dof.FarIntensity = 0.12
dof.FocusDistance = 120
dof.InFocusRadius = 200
dof.NearIntensity = 0
dof.Parent = Lighting
-- vrais nuages volumétriques
local clouds = Instance.new("Clouds")
clouds.Cover = 0.55
clouds.Density = 0.7
clouds.Color = Color3.fromRGB(245, 247, 252)
clouds.Parent = workspace.Terrain
-- océan réaliste (reflets, vagues, transparence)
Terrain.WaterColor = Color3.fromRGB(22, 92, 130)
Terrain.WaterReflectance = 1
Terrain.WaterTransparency = 0.35
Terrain.WaterWaveSize = 0.18
Terrain.WaterWaveSpeed = 12
-- herbe animée par le vent
Terrain.Decoration = true
-- cycle jour / nuit continu (une journée = 24 minutes)
task.spawn(function()
	while true do
		task.wait(1)
		Lighting.ClockTime = (Lighting.ClockTime + 1 / 60) % 24
		local night = Lighting.ClockTime < 6.2 or Lighting.ClockTime > 18.3
		clouds.Color = night and Color3.fromRGB(70, 78, 96) or Color3.fromRGB(245, 247, 252)
	end
end)

----------------------------------------------------------------------------------------------
-- terrain : plaine du royaume + neige du Royaume de Givre + océan
----------------------------------------------------------------------------------------------
local IX, IZ = 1500, 0 -- centre du Royaume de Givre
Terrain:FillBlock(CFrame.new(0, -6, 0), Vector3.new(3000, 8, 3000), Enum.Material.Water)
Terrain:FillBlock(CFrame.new(IX, -6, 0), Vector3.new(1400, 8, 1400), Enum.Material.Water)
Terrain:FillBlock(CFrame.new(0, -10, 0), Vector3.new(1700, 20, 1700), Enum.Material.Grass)
Terrain:FillBlock(CFrame.new(IX, -10, IZ), Vector3.new(1000, 20, 1000), Enum.Material.Snow)
Terrain:FillBlock(CFrame.new(875, -10, 0), Vector3.new(350, 20, 40), Enum.Material.Asphalt) -- route vers le givre
for i = 1, 10 do
	local a = i / 10 * math.pi * 2
	if i ~= 10 then -- pas de colline sur la route
		Terrain:FillBall(Vector3.new(math.cos(a) * 780, -40, math.sin(a) * 780), 110, Enum.Material.Grass)
	end
	if i ~= 5 then Terrain:FillBall(Vector3.new(IX + math.cos(a) * 470, -30, IZ + math.sin(a) * 470), 120, Enum.Material.Snow) end
end
Terrain:SetMaterialColor(Enum.Material.Grass, Color3.fromRGB(96, 150, 72))

local spawnPoint = Instance.new("SpawnLocation")
spawnPoint.Anchored = true
spawnPoint.Size = Vector3.new(14, 1, 14)
spawnPoint.CFrame = CFrame.new(0, 0.5, 150)
spawnPoint.Material = Enum.Material.Marble
spawnPoint.Color = MARBLE
spawnPoint.Parent = WORLD

----------------------------------------------------------------------------------------------
-- arbres (feuillage qui change avec les saisons)
----------------------------------------------------------------------------------------------
local trees = folder("Arbres")
local function tree(pos: Vector3, s: number)
	local m = Instance.new("Model")
	m.Name = "Arbre"
	m.Parent = trees
	column(m, pos + Vector3.new(0, 4 * s, 0), 8 * s, 0.7 * s, { Material = Enum.Material.Wood, Color = Color3.fromRGB(105, 74, 48) })
	for k = 1, 4 do
		local off = Vector3.new(math.random(-20, 20) / 10, 9 + k * 0.8, math.random(-20, 20) / 10) * s
		local leaf = part(m, {
			Shape = Enum.PartType.Ball,
			Size = Vector3.new(6, 6, 6) * s * (1.1 - k * 0.12),
			CFrame = CFrame.new(pos + off),
			Material = Enum.Material.Grass,
			Color = Color3.fromRGB(62, 140, 58),
			CanCollide = false,
		})
		leaf:SetAttribute("Shade", math.random(85, 115) / 100)
		CollectionService:AddTag(leaf, "Leaves")
	end
end

----------------------------------------------------------------------------------------------
-- PALAIS IMPÉRIAL
----------------------------------------------------------------------------------------------
local palace = folder("PalaisImperial")
part(palace, { Size = Vector3.new(200, 4, 150), CFrame = CFrame.new(0, 2, 0), Material = Enum.Material.Marble, Color = MARBLE })
for i = 0, 5 do -- marches
	part(palace, { Size = Vector3.new(60, 0.7, 4), CFrame = CFrame.new(0, 0.35 + i * 0.66, 77 + (5 - i) * 2), Material = Enum.Material.Marble, Color = MARBLE })
end
for f = 0, 3 do -- étages : dalles, verre, colonnes
	local y = 4 + f * 18
	local w, d = 120 - f * 16, 80 - f * 10
	part(palace, { Size = Vector3.new(w + 6, 2, d + 6), CFrame = CFrame.new(0, y + 18, 0), Material = Enum.Material.Marble, Color = MARBLE })
	part(palace, { Size = Vector3.new(w + 7, 0.6, d + 7), CFrame = CFrame.new(0, y + 18.9, 0), Material = Enum.Material.Metal, Color = GOLD, Reflectance = 0.25 })
	for _, side in { -1, 1 } do
		if f == 0 and side == 1 then
			-- entrée ouverte au rez-de-chaussée
			part(palace, { Size = Vector3.new(0.6, 16, d), CFrame = CFrame.new(side * w / 2, y + 9, 0), Material = Enum.Material.Glass, Color = Color3.fromRGB(190, 225, 245), Transparency = 0.55, Reflectance = 0.3 })
			part(palace, { Size = Vector3.new(0.6, 16, d), CFrame = CFrame.new(-side * w / 2, y + 9, 0), Material = Enum.Material.Glass, Color = Color3.fromRGB(190, 225, 245), Transparency = 0.55, Reflectance = 0.3 })
			continue
		end
		part(palace, { Size = Vector3.new(w, 16, 0.6), CFrame = CFrame.new(0, y + 9, side * d / 2), Material = Enum.Material.Glass, Color = Color3.fromRGB(190, 225, 245), Transparency = 0.55, Reflectance = 0.3 })
		part(palace, { Size = Vector3.new(0.6, 16, d), CFrame = CFrame.new(side * w / 2, y + 9, 0), Material = Enum.Material.Glass, Color = Color3.fromRGB(190, 225, 245), Transparency = 0.55, Reflectance = 0.3 })
	end
	local n = 8
	for c = 0, n - 1 do
		local x = -w / 2 + 4 + c * (w - 8) / (n - 1)
		for _, side in { -1, 1 } do
			column(palace, Vector3.new(x, y + 9, side * (d / 2 + 3)), 16, 1.3, { Material = Enum.Material.Marble, Color = MARBLE })
			column(palace, Vector3.new(x, y + 1, side * (d / 2 + 3)), 1, 1.7, { Material = Enum.Material.Metal, Color = GOLD })
			column(palace, Vector3.new(x, y + 17, side * (d / 2 + 3)), 1, 1.7, { Material = Enum.Material.Metal, Color = GOLD })
		end
	end
end
-- dôme doré et tours d'angle
part(palace, { Shape = Enum.PartType.Ball, Size = Vector3.new(44, 44, 44), CFrame = CFrame.new(0, 80, 0), Material = Enum.Material.Glass, Color = Color3.fromRGB(230, 240, 255), Transparency = 0.2, Reflectance = 0.4 })
column(palace, Vector3.new(0, 104, 0), 8, 1.2, { Material = Enum.Material.Metal, Color = GOLD, Reflectance = 0.3 })
for _, sx in { -1, 1 } do
	for _, sz in { -1, 1 } do
		local p = Vector3.new(sx * 92, 0, sz * 66)
		column(palace, p + Vector3.new(0, 40, 0), 76, 8, { Material = Enum.Material.Marble, Color = MARBLE })
		for r = 1, 4 do
			column(palace, p + Vector3.new(0, r * 18, 0), 1.2, 8.5, { Material = Enum.Material.Metal, Color = GOLD })
		end
		part(palace, { Shape = Enum.PartType.Ball, Size = Vector3.new(14, 14, 14), CFrame = CFrame.new(p + Vector3.new(0, 79, 0)), Material = Enum.Material.Metal, Color = GOLD, Reflectance = 0.3 })
	end
end
-- trône
local throne = part(palace, { Class = "Seat", Size = Vector3.new(4, 1, 4), CFrame = CFrame.new(0, 5.5, -20), Material = Enum.Material.Metal, Color = GOLD })
throne.Name = "Trone"
part(palace, { Size = Vector3.new(5, 9, 1), CFrame = CFrame.new(0, 9.5, -22.5), Material = Enum.Material.Metal, Color = GOLD, Reflectance = 0.3 })
part(palace, { Size = Vector3.new(14, 0.2, 40), CFrame = CFrame.new(0, 4.1, 10), Material = Enum.Material.Fabric, Color = Color3.fromRGB(150, 20, 34) })
-- jardins : allée, haies, fontaine, arbres
part(palace, { Size = Vector3.new(16, 0.4, 160), CFrame = CFrame.new(0, 0.2, 160), Material = Enum.Material.Marble, Color = MARBLE })
for _, sx in { -1, 1 } do
	for k = 0, 6 do
		part(palace, { Size = Vector3.new(3, 3, 18), CFrame = CFrame.new(sx * 16, 1.5, 100 + k * 22), Material = Enum.Material.Grass, Color = Color3.fromRGB(46, 110, 50) })
		local lamp = column(palace, Vector3.new(sx * 11, 4, 104 + k * 22), 8, 0.25, { Material = Enum.Material.Metal, Color = Color3.fromRGB(30, 30, 34) })
		local bulb = part(palace, { Shape = Enum.PartType.Ball, Size = Vector3.new(1.6, 1.6, 1.6), CFrame = lamp.CFrame * CFrame.new(4.5, 0, 0), Material = Enum.Material.Neon, Color = Color3.fromRGB(200, 255, 255) })
		local l = Instance.new("PointLight")
		l.Range = 18
		l.Brightness = 1.2
		l.Parent = bulb
		tree(Vector3.new(sx * (40 + math.random(0, 60)), 0, 100 + k * 25), 1 + math.random() * 0.6)
	end
end
column(palace, Vector3.new(0, 1, 260), 2, 14, { Material = Enum.Material.Marble, Color = MARBLE })
local water = column(palace, Vector3.new(0, 1.6, 260), 0.4, 12.5, { Material = Enum.Material.Glass, Color = Color3.fromRGB(60, 150, 220), Transparency = 0.3, Reflectance = 0.4 })
local jet = Instance.new("ParticleEmitter")
jet.Texture = "rbxasset://textures/particles/sparkles_main.dds"
jet.Color = ColorSequence.new(Color3.fromRGB(200, 235, 255))
jet.Speed = NumberRange.new(18, 24)
jet.SpreadAngle = Vector2.new(8, 8)
jet.Acceleration = Vector3.new(0, -30, 0)
jet.Lifetime = NumberRange.new(1.2, 1.6)
jet.Rate = 120
jet.Size = NumberSequence.new(0.5)
jet.EmissionDirection = Enum.NormalId.Right -- axe du cylindre tourné vers le haut
jet.Parent = water

----------------------------------------------------------------------------------------------
-- VILLE + INTÉRIEURS (portes lumineuses avec invite « Entrer »)
----------------------------------------------------------------------------------------------
local town = folder("Ville")
local rooms = folder("Interieurs")
local ROOM_Y = 1200
local roomCount = 0

local function getStats(player: Player): IntValue?
	local ls = player:FindFirstChild("leaderstats")
	return ls and ls:FindFirstChild("Pièces") :: IntValue?
end

local function pay(player: Player, price: number): boolean
	local coins = getStats(player)
	if not coins or coins.Value < price then
		toast(player, "Pas assez de pièces (" .. price .. " 💰 nécessaires).")
		return false
	end
	coins.Value -= price
	return true
end

local function tpTo(player: Player, cf: CFrame)
	local ch = player.Character
	local hum = ch and ch:FindFirstChildOfClass("Humanoid")
	if hum then
		hum.Sit = false
	end
	if ch then
		ch:PivotTo(cf)
	end
end

local function prompt(p: BasePart, action: string, object: string, fn: (Player) -> ())
	local pr = Instance.new("ProximityPrompt")
	pr.ActionText = action
	pr.ObjectText = object
	pr.MaxActivationDistance = 10
	pr.RequiresLineOfSight = false
	pr.Parent = p
	pr.Triggered:Connect(fn)
	return pr
end

local function accessory(player: Player, name: string, build: (BasePart) -> BasePart)
	local ch = player.Character
	local head = ch and ch:FindFirstChild("Head") :: BasePart?
	if not head then
		return
	end
	local old = ch:FindFirstChild("Acc_" .. name)
	if old then
		old:Destroy()
	end
	local p = build(head)
	p.Name = "Acc_" .. name
	p.Anchored = false
	p.CanCollide = false
	p.Massless = true
	local w = Instance.new("WeldConstraint")
	w.Part0 = head
	w.Part1 = p
	w.Parent = p
	p.Parent = ch
end

local SHOP = {
	{ name = "Couronne", price = 40, build = function(h: BasePart)
		return part(WORLD, { Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.6, 1.4, 1.4), CFrame = h.CFrame * CFrame.new(0, 0.85, 0) * CFrame.Angles(0, 0, math.rad(90)), Material = Enum.Material.Metal, Color = GOLD, Reflectance = 0.4 })
	end },
	{ name = "Lunettes", price = 15, build = function(h: BasePart)
		return part(WORLD, { Size = Vector3.new(1.1, 0.25, 0.1), CFrame = h.CFrame * CFrame.new(0, 0.15, -0.6), Material = Enum.Material.Glass, Color = Color3.fromRGB(20, 20, 25), Reflectance = 0.5 })
	end },
	{ name = "Chapeau", price = 20, build = function(h: BasePart)
		return part(WORLD, { Shape = Enum.PartType.Cylinder, Size = Vector3.new(1, 1.3, 1.3), CFrame = h.CFrame * CFrame.new(0, 1, 0) * CFrame.Angles(0, 0, math.rad(90)), Material = Enum.Material.Fabric, Color = Color3.fromRGB(25, 25, 30) })
	end },
	{ name = "Auréole", price = 60, build = function(h: BasePart)
		return part(WORLD, { Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.15, 1.6, 1.6), CFrame = h.CFrame * CFrame.new(0, 1.4, 0) * CFrame.Angles(0, 0, math.rad(90)), Material = Enum.Material.Neon, Color = Color3.fromRGB(255, 230, 140) })
	end },
	{ name = "Masque", price = 25, build = function(h: BasePart)
		return part(WORLD, { Size = Vector3.new(1.2, 0.5, 0.1), CFrame = h.CFrame * CFrame.new(0, 0.15, -0.62), Material = Enum.Material.SmoothPlastic, Color = Color3.fromRGB(150, 20, 34) })
	end },
}
local MENU = {
	restaurant = { { "Pizza royale", 8 }, { "Couscous", 10 }, { "Sushi", 12 } },
	cafe = { { "Chocolat chaud", 4 }, { "Croissant", 3 }, { "Thé à la menthe", 3 } },
}

local function makeRoom(kind: string, outside: CFrame): CFrame
	roomCount += 1
	local base = Vector3.new(-3000 + (roomCount % 20) * 70, ROOM_Y, -3000 + math.floor(roomCount / 20) * 70)
	local r = folder(kind .. roomCount, rooms)
	local W, D, H = 40, 30, 14
	local floorMat = kind == "boutique" and Enum.Material.Marble or Enum.Material.WoodPlanks
	part(r, { Size = Vector3.new(W, 1, D), CFrame = CFrame.new(base), Material = floorMat, Color = kind == "boutique" and MARBLE or Color3.fromRGB(140, 96, 64) })
	part(r, { Size = Vector3.new(W, 1, D), CFrame = CFrame.new(base + Vector3.new(0, H, 0)), Material = Enum.Material.SmoothPlastic, Color = Color3.fromRGB(245, 242, 235) })
	local wallColor = kind == "restaurant" and Color3.fromRGB(150, 60, 50) or kind == "cafe" and Color3.fromRGB(190, 150, 110) or Color3.fromRGB(236, 230, 218)
	for _, s in { -1, 1 } do
		part(r, { Size = Vector3.new(W, H, 1), CFrame = CFrame.new(base + Vector3.new(0, H / 2, s * D / 2)), Material = Enum.Material.Plaster, Color = wallColor })
		part(r, { Size = Vector3.new(1, H, D), CFrame = CFrame.new(base + Vector3.new(s * W / 2, H / 2, 0)), Material = Enum.Material.Plaster, Color = wallColor })
	end
	for _, x in { -10, 10 } do
		local lampe = part(r, { Size = Vector3.new(3, 0.4, 3), CFrame = CFrame.new(base + Vector3.new(x, H - 0.8, 0)), Material = Enum.Material.Neon, Color = Color3.fromRGB(255, 240, 210) })
		local l = Instance.new("PointLight")
		l.Range = 30
		l.Brightness = 1.4
		l.Color = Color3.fromRGB(255, 225, 180)
		l.Parent = lampe
	end
	-- porte de sortie
	local exitDoor = part(r, { Size = Vector3.new(5, 9, 0.4), CFrame = CFrame.new(base + Vector3.new(0, 5, D / 2 - 0.8)), Material = Enum.Material.Wood, Color = Color3.fromRGB(110, 70, 40) })
	prompt(exitDoor, "Sortir", "🚪 Porte", function(pl)
		tpTo(pl, outside)
	end)
	local inside = CFrame.new(base + Vector3.new(0, 4, D / 2 - 5)) * CFrame.Angles(0, 0, 0)

	if kind == "maison" then
		local sofa = part(r, { Class = "Seat", Size = Vector3.new(8, 1.5, 3), CFrame = CFrame.new(base + Vector3.new(-8, 1.5, -6)), Material = Enum.Material.Fabric, Color = Color3.fromRGB(70, 90, 140) })
		sofa.Name = "Canape"
		part(r, { Size = Vector3.new(8, 3, 1), CFrame = CFrame.new(base + Vector3.new(-8, 3, -7.6)), Material = Enum.Material.Fabric, Color = Color3.fromRGB(70, 90, 140) })
		part(r, { Size = Vector3.new(10, 5.5, 0.4), CFrame = CFrame.new(base + Vector3.new(-8, 6, 14)), Material = Enum.Material.Glass, Color = Color3.fromRGB(15, 15, 20), Reflectance = 0.3 })
		local tv = part(r, { Size = Vector3.new(9.4, 5, 0.1), CFrame = CFrame.new(base + Vector3.new(-8, 6, 13.75)), Material = Enum.Material.Neon, Color = Color3.fromRGB(40, 90, 160), Transparency = 0.2 })
		prompt(tv, "Changer de chaîne", "📺 Télé", function()
			tv.Color = Color3.fromHSV(math.random(), 0.6, 0.8)
		end)
		local bed = part(r, { Size = Vector3.new(7, 2, 10), CFrame = CFrame.new(base + Vector3.new(13, 1.5, -6)), Material = Enum.Material.Fabric, Color = Color3.fromRGB(240, 240, 245) })
		part(r, { Size = Vector3.new(7, 4, 1), CFrame = CFrame.new(base + Vector3.new(13, 3, -11)), Material = Enum.Material.Wood, Color = Color3.fromRGB(110, 70, 40) })
		prompt(bed, "Faire une sieste", "🛏️ Lit", function(pl)
			Lighting.ClockTime = (Lighting.ClockTime + 3) % 24
			toast(pl, "Bonne sieste ! (+3 h)")
		end)
		local fridge = part(r, { Size = Vector3.new(3, 8, 3), CFrame = CFrame.new(base + Vector3.new(17, 5, 10)), Material = Enum.Material.Metal, Color = Color3.fromRGB(220, 224, 228), Reflectance = 0.2 })
		prompt(fridge, "Prendre un snack", "🧊 Frigo", function(pl)
			local hum = pl.Character and pl.Character:FindFirstChildOfClass("Humanoid")
			if hum then
				hum.Health = hum.MaxHealth
			end
			toast(pl, "Miam ! Énergie au maximum.")
		end)
		part(r, { Size = Vector3.new(10, 10, 2), CFrame = CFrame.new(base + Vector3.new(-14, 5.5, -13.5)), Material = Enum.Material.Wood, Color = Color3.fromRGB(96, 62, 38) })
	elseif kind == "boutique" then
		for i, item in SHOP do
			local x = -16 + (i - 1) * 8
			local stand = column(r, base + Vector3.new(x, 2, -8), 3, 1.5, { Material = Enum.Material.Marble, Color = MARBLE })
			local shown = item.build(stand)
			shown.CFrame = CFrame.new(base + Vector3.new(x, 4.5, -8)) * (shown.CFrame - shown.CFrame.Position)
			shown.Parent = r
			prompt(stand, "Acheter (" .. item.price .. " 💰)", item.name, function(pl)
				if pay(pl, item.price) then
					accessory(pl, item.name, item.build)
					toast(pl, item.name .. " achetée ! Elle est sur toi.")
				end
			end)
		end
	else
		local menu = MENU[kind] or MENU.cafe
		part(r, { Size = Vector3.new(24, 4, 3), CFrame = CFrame.new(base + Vector3.new(0, 2.5, -10)), Material = Enum.Material.Wood, Color = Color3.fromRGB(90, 56, 36) })
		for i, dish in menu do
			local spot = part(r, { Size = Vector3.new(6, 0.3, 2.5), CFrame = CFrame.new(base + Vector3.new(-8 + (i - 1) * 8, 4.65, -10)), Material = Enum.Material.Marble, Color = MARBLE })
			prompt(spot, "Commander (" .. dish[2] .. " 💰)", dish[1], function(pl)
				if pay(pl, dish[2]) then
					local hum = pl.Character and pl.Character:FindFirstChildOfClass("Humanoid")
					if hum then
						hum.Health = hum.MaxHealth
					end
					toast(pl, dish[1] .. " servi. Bon appétit !")
				end
			end)
		end
		for t = 0, 3 do
			local tp = base + Vector3.new(-12 + t * 8, 0, 4)
			column(r, tp + Vector3.new(0, 1.8, 0), 3, 2.2, { Material = Enum.Material.Wood, Color = Color3.fromRGB(120, 80, 50) })
			for _, s in { -1, 1 } do
				part(r, { Class = "Seat", Size = Vector3.new(2, 1, 2), CFrame = CFrame.new(tp + Vector3.new(s * 3.2, 1.5, 0)), Material = Enum.Material.Fabric, Color = Color3.fromRGB(150, 20, 34) })
			end
		end
	end
	return inside
end

local function building(pos: Vector3, size: Vector3, color: Color3, kind: string, label: string, parent: Instance, snowRoof: boolean?)
	local b = Instance.new("Model")
	b.Name = label
	b.Parent = parent
	part(b, { Size = size, CFrame = CFrame.new(pos + Vector3.new(0, size.Y / 2, 0)), Material = Enum.Material.Brick, Color = color })
	-- toit en deux pentes
	for _, s in { -1, 1 } do
		part(b, {
			Class = "WedgePart",
			Size = Vector3.new(size.X + 1, size.Y * 0.45, size.Z / 2 + 0.5),
			CFrame = CFrame.new(pos + Vector3.new(0, size.Y + size.Y * 0.225, s * size.Z / 4)) * CFrame.Angles(0, s == 1 and math.pi or 0, 0),
			Material = snowRoof and Enum.Material.Snow or Enum.Material.Slate,
			Color = snowRoof and Color3.fromRGB(245, 248, 252) or Color3.fromRGB(60, 70, 96),
		})
	end
	-- fenêtres
	for _, x in { -size.X / 3, size.X / 3 } do
		part(b, { Size = Vector3.new(3, 3, 0.2), CFrame = CFrame.new(pos + Vector3.new(x, size.Y * 0.6, size.Z / 2 + 0.1)), Material = Enum.Material.Glass, Color = Color3.fromRGB(255, 225, 160), Transparency = 0.1 })
	end
	local door = part(b, { Size = Vector3.new(4, 7, 0.3), CFrame = CFrame.new(pos + Vector3.new(0, 3.5, size.Z / 2 + 0.2)), Material = Enum.Material.Wood, Color = Color3.fromRGB(110, 70, 40) })
	local glow = part(b, { Size = Vector3.new(4.6, 0.3, 0.4), CFrame = CFrame.new(pos + Vector3.new(0, 7.3, size.Z / 2 + 0.3)), Material = Enum.Material.Neon, Color = Color3.fromRGB(255, 210, 120) })
	glow.CanCollide = false
	local outside = CFrame.new(pos + Vector3.new(0, 4, size.Z / 2 + 7))
	local inside: CFrame? = nil
	prompt(door, "Entrer", "🚪 " .. label, function(pl)
		if not inside then
			inside = makeRoom(kind, outside)
		end
		tpTo(pl, inside :: CFrame)
		toast(pl, "Bienvenue : " .. label)
	end)
end

local KINDS = {
	{ "maison", "Maison" }, { "boutique", "Boutique royale" }, { "restaurant", "Restaurant" },
	{ "cafe", "Café" }, { "maison", "Appartement" }, { "maison", "Villa" },
}
for i = 0, 11 do
	local k = KINDS[i % #KINDS + 1]
	local side = (i % 2 == 0) and -1 or 1
	local row = math.floor(i / 2)
	local col = Color3.fromHSV(0.05 + (i * 0.07) % 0.15, 0.35, 0.85)
	building(Vector3.new(side * 60, 0, 330 + row * 40), Vector3.new(22, 14 + (i % 3) * 4, 18), col, k[1], k[2], town)
end
part(town, { Size = Vector3.new(30, 0.4, 260), CFrame = CFrame.new(0, 0.2, 430), Material = Enum.Material.Asphalt, Color = Color3.fromRGB(50, 52, 58) })

----------------------------------------------------------------------------------------------
-- ROYAUME DE GIVRE
----------------------------------------------------------------------------------------------
local ice = folder("RoyaumeDeGivre")
local C = Vector3.new(IX, 0, IZ)
local LAKE = C + Vector3.new(0, 0, 120)

-- lac gelé : glace très glissante
local lake = column(ice, LAKE + Vector3.new(0, 0.3, 0), 0.6, 150, {
	Material = Enum.Material.Ice,
	Color = Color3.fromRGB(185, 225, 250),
	Reflectance = 0.25,
	CustomPhysicalProperties = PhysicalProperties.new(0.9, 0.02, 0.05, 100, 1),
})
lake.Name = "LacGele"

-- château de glace
local castle = Instance.new("Model")
castle.Name = "ChateauDeGlace"
castle.Parent = ice
local CC = C + Vector3.new(0, 0, -140)
local function iceBlock(size: Vector3, cf: CFrame)
	return part(castle, { Size = size, CFrame = cf, Material = Enum.Material.Glass, Color = ICE, Transparency = 0.25, Reflectance = 0.35 })
end
local KW, KH = 70, 60
iceBlock(Vector3.new(KW, 2, KW), CFrame.new(CC + Vector3.new(0, 1, 0)))
iceBlock(Vector3.new(KW, 2, KW), CFrame.new(CC + Vector3.new(0, KH, 0)))
iceBlock(Vector3.new(KW, KH, 2), CFrame.new(CC + Vector3.new(0, KH / 2, -KW / 2)))
iceBlock(Vector3.new(2, KH, KW), CFrame.new(CC + Vector3.new(-KW / 2, KH / 2, 0)))
iceBlock(Vector3.new(2, KH, KW), CFrame.new(CC + Vector3.new(KW / 2, KH / 2, 0)))
for _, s in { -1, 1 } do -- façade avec grande porte
	iceBlock(Vector3.new(KW / 2 - 8, KH, 2), CFrame.new(CC + Vector3.new(s * (KW / 4 + 4), KH / 2, KW / 2)))
end
iceBlock(Vector3.new(16, KH - 20, 2), CFrame.new(CC + Vector3.new(0, 20 + (KH - 20) / 2, KW / 2)))
-- donjon central et flèches
column(castle, CC + Vector3.new(0, KH + 25, 0), 50, 14, { Material = Enum.Material.Glass, Color = ICE, Transparency = 0.2, Reflectance = 0.35 })
local function spire(base: Vector3, r: number, h: number)
	local steps = 8
	for k = 0, steps - 1 do
		column(castle, base + Vector3.new(0, (k + 0.5) * h / steps, 0), h / steps, r * (1 - k / steps) + 0.2, { Material = Enum.Material.Glass, Color = Color3.fromRGB(200, 235, 255), Transparency = 0.15, Reflectance = 0.4 })
	end
	part(castle, { Shape = Enum.PartType.Ball, Size = Vector3.new(2, 2, 2), CFrame = CFrame.new(base + Vector3.new(0, h + 1, 0)), Material = Enum.Material.Neon, Color = Color3.fromRGB(160, 230, 255) })
end
spire(CC + Vector3.new(0, KH + 50, 0), 15, 40)
for i = 0, 7 do
	local a = i / 8 * math.pi * 2
	local p = CC + Vector3.new(math.cos(a) * 62, 0, math.sin(a) * 62)
	local h = 50 + (i % 2) * 25
	column(castle, p + Vector3.new(0, h / 2, 0), h, 7, { Material = Enum.Material.Glass, Color = ICE, Transparency = 0.2, Reflectance = 0.35 })
	spire(p + Vector3.new(0, h, 0), 8, 26)
end
-- cristaux
for i = 1, 40 do
	local a = math.random() * math.pi * 2
	local d = 90 + math.random() * 60
	local h = 6 + math.random() * 14
	part(castle, {
		Size = Vector3.new(2 + math.random() * 2, h, 2 + math.random() * 2),
		CFrame = CFrame.new(CC + Vector3.new(math.cos(a) * d, h / 2 - 1, math.sin(a) * d)) * CFrame.Angles(math.random() * 0.5 - 0.25, math.random() * 3, math.random() * 0.5 - 0.25),
		Material = Enum.Material.Neon,
		Color = Color3.fromRGB(150, 220, 255),
		Transparency = 0.35,
	})
end
-- trône de glace
local iceThrone = part(castle, { Class = "Seat", Size = Vector3.new(5, 1, 5), CFrame = CFrame.new(CC + Vector3.new(0, 3, -25)), Material = Enum.Material.Glass, Color = ICE, Transparency = 0.1 })
iceThrone.Name = "TroneDeGlace"
part(castle, { Size = Vector3.new(6, 12, 1.5), CFrame = CFrame.new(CC + Vector3.new(0, 8, -28)), Material = Enum.Material.Neon, Color = Color3.fromRGB(170, 225, 255), Transparency = 0.3 })

-- sapins enneigés
for i = 1, 70 do
	local a = math.random() * math.pi * 2
	local d = 200 + math.random() * 230
	local p = C + Vector3.new(math.cos(a) * d, 0, math.sin(a) * d)
	local s = 0.8 + math.random() * 0.8
	if (p - LAKE).Magnitude < 170 or (p - CC).Magnitude < 90 or math.abs(p.Z) < 14 and p.X < IX then
		continue
	end
	column(ice, p + Vector3.new(0, 3 * s, 0), 6 * s, 0.6 * s, { Material = Enum.Material.Wood, Color = Color3.fromRGB(90, 62, 40) })
	for k = 0, 3 do
		column(ice, p + Vector3.new(0, (5 + k * 3) * s, 0), 3 * s, (5 - k * 1.1) * s, { Material = Enum.Material.Grass, Color = Color3.fromRGB(34, 84, 60) })
		column(ice, p + Vector3.new(0, (6.6 + k * 3) * s, 0), 0.4 * s, (4.6 - k * 1.1) * s, { Material = Enum.Material.Snow, Color = Color3.fromRGB(245, 248, 252) })
	end
end
-- village de chalets avec portes
for i = 0, 5 do
	local a = math.rad(-40 + i * 22)
	local p = C + Vector3.new(math.cos(a) * 330, 0, math.sin(a) * 330)
	local k = KINDS[i % #KINDS + 1]
	building(p, Vector3.new(18, 12, 16), Color3.fromRGB(150, 110, 76), k[1], k[2] .. " du Givre", ice, true)
end

-- pingouins
local penguins: { Model } = {}
for i = 1, 24 do
	local m = Instance.new("Model")
	m.Name = "Pingouin"
	local a = i / 24 * math.pi * 2
	local p = LAKE + Vector3.new(math.cos(a) * 160, 0, math.sin(a) * 160)
	local body = part(m, { Shape = Enum.PartType.Ball, Size = Vector3.new(2.2, 2.2, 2.2), CFrame = CFrame.new(p + Vector3.new(0, 1.2, 0)), Material = Enum.Material.SmoothPlastic, Color = Color3.fromRGB(25, 28, 36) })
	part(m, { Shape = Enum.PartType.Ball, Size = Vector3.new(1.6, 1.8, 1.6), CFrame = body.CFrame * CFrame.new(0, -0.1, -0.35), Material = Enum.Material.SmoothPlastic, Color = Color3.fromRGB(245, 245, 245) })
	part(m, { Shape = Enum.PartType.Ball, Size = Vector3.new(1.4, 1.4, 1.4), CFrame = body.CFrame * CFrame.new(0, 1.3, 0), Material = Enum.Material.SmoothPlastic, Color = Color3.fromRGB(25, 28, 36) })
	part(m, { Size = Vector3.new(0.3, 0.25, 0.6), CFrame = body.CFrame * CFrame.new(0, 1.25, -0.8), Material = Enum.Material.SmoothPlastic, Color = Color3.fromRGB(240, 150, 40) })
	for _, s in { -1, 1 } do
		part(m, { Size = Vector3.new(0.2, 0.2, 0.2), CFrame = body.CFrame * CFrame.new(s * 0.3, 1.5, -0.6), Material = Enum.Material.Neon, Color = Color3.new(1, 1, 1) })
	end
	m.PrimaryPart = body
	m:PivotTo(CFrame.new(m:GetPivot().Position) * CFrame.Angles(0, -a, 0))
	for _, d in m:GetDescendants() do
		if d:IsA("BasePart") then
			d.CanCollide = false
		end
	end
	m.Parent = ice
	table.insert(penguins, m)
end

-- aurore boréale
local aurora: { BasePart } = {}
for i = 0, 7 do
	local a = part(ice, {
		Size = Vector3.new(260, 40, 1),
		CFrame = CFrame.new(C + Vector3.new(0, 260 + i * 6, -260 + i * 30)),
		Material = Enum.Material.Neon,
		Color = Color3.fromHSV(0.38 + i * 0.03, 0.8, 1),
		Transparency = 0.75,
		CanCollide = false,
		CastShadow = false,
	})
	table.insert(aurora, a)
end

-- traîneau à huskies qui fait le tour du lac
local sled = Instance.new("Model")
sled.Name = "Traineau"
sled.Parent = ice
local sledBase = part(sled, { Size = Vector3.new(4, 1, 7), CFrame = CFrame.new(), Material = Enum.Material.Wood, Color = Color3.fromRGB(120, 76, 44) })
local sledSeat = part(sled, { Class = "Seat", Size = Vector3.new(3, 1, 3), CFrame = CFrame.new(), Material = Enum.Material.Fabric, Color = Color3.fromRGB(150, 20, 34) })
sledSeat.Name = "SiegeTraineau"
local dogs: { BasePart } = {}
for i = 0, 3 do
	local d = part(sled, { Size = Vector3.new(1.2, 1.4, 3), CFrame = CFrame.new(), Material = Enum.Material.Fabric, Color = Color3.fromRGB(200, 205, 215), CanCollide = false })
	table.insert(dogs, d)
end
local sledA = 0
local RADIUS = 175

----------------------------------------------------------------------------------------------
-- animation (pingouins, aurore, traîneau)
----------------------------------------------------------------------------------------------
local t0 = os.clock()
RunService.Heartbeat:Connect(function(dt)
	local t = os.clock() - t0
	for i, m in penguins do
		local cf = m:GetPivot()
		local waddle = math.sin(t * 6 + i) * 0.12
		local turn = math.sin(t * 0.3 + i * 1.7) * dt * 0.4
		local nextCf = cf * CFrame.Angles(0, turn, 0) * CFrame.new(0, 0, -dt * 1.5)
		local pos = nextCf.Position
		local fromLake = Vector3.new(pos.X - LAKE.X, 0, pos.Z - LAKE.Z)
		if fromLake.Magnitude > 190 or fromLake.Magnitude < 130 then
			nextCf = cf * CFrame.Angles(0, math.pi * dt, 0)
		end
		local _, yaw, _ = nextCf:ToEulerAnglesYXZ()
		m:PivotTo(CFrame.new(nextCf.Position) * CFrame.Angles(0, yaw, waddle))
	end
	for i, a in aurora do
		a.CFrame = CFrame.new(C + Vector3.new(math.sin(t * 0.2 + i) * 30, 260 + i * 6 + math.sin(t * 0.5 + i) * 8, -260 + i * 30)) * CFrame.Angles(0, math.sin(t * 0.1 + i) * 0.3, math.sin(t * 0.3 + i) * 0.1)
		a.Transparency = 0.7 + math.sin(t + i) * 0.1
	end
	sledA += dt * 0.12
	local p = LAKE + Vector3.new(math.cos(sledA) * RADIUS, 1, math.sin(sledA) * RADIUS)
	local ahead = LAKE + Vector3.new(math.cos(sledA + 0.05) * RADIUS, 1, math.sin(sledA + 0.05) * RADIUS)
	local cf = CFrame.lookAt(p, ahead)
	sledBase.CFrame = cf
	sledSeat.CFrame = cf * CFrame.new(0, 1, 1)
	for i, d in dogs do
		local row = math.floor((i - 1) / 2)
		local side = ((i - 1) % 2 == 0) and -1 or 1
		d.CFrame = cf * CFrame.new(side * 1.2, 0.6 + math.abs(math.sin(t * 10 + i)) * 0.3, -7 - row * 4)
	end
end)

----------------------------------------------------------------------------------------------
-- SAISONS
----------------------------------------------------------------------------------------------
local ORDER = { "printemps", "ete", "automne", "hiver" }
local LEAF = {
	printemps = Color3.fromRGB(130, 200, 110),
	ete = Color3.fromRGB(62, 140, 58),
	automne = Color3.fromRGB(205, 110, 40),
	hiver = Color3.fromRGB(236, 240, 246),
}
local GRASS = {
	printemps = Color3.fromRGB(110, 170, 80),
	ete = Color3.fromRGB(96, 150, 72),
	automne = Color3.fromRGB(150, 130, 60),
	hiver = Color3.fromRGB(238, 242, 248),
}
local function applySeason(s: string)
	seasonValue.Value = s
	for _, leaf in CollectionService:GetTagged("Leaves") do
		local shade = (leaf:GetAttribute("Shade") or 1) :: number
		local c = LEAF[s]
		;(leaf :: BasePart).Color = Color3.new(math.min(1, c.R * shade), math.min(1, c.G * shade), math.min(1, c.B * shade))
		;(leaf :: BasePart).Material = s == "hiver" and Enum.Material.Snow or Enum.Material.Grass
	end
	Terrain:SetMaterialColor(Enum.Material.Grass, GRASS[s])
end
local function nextSeason()
	local i = table.find(ORDER, seasonValue.Value) or 2
	applySeason(ORDER[i % 4 + 1])
end
applySeason("ete")
task.spawn(function()
	while true do
		task.wait(360)
		nextSeason()
	end
end)
local lastSeasonChange = 0
SeasonEvent.OnServerEvent:Connect(function()
	if os.clock() - lastSeasonChange < 4 then
		return
	end
	lastSeasonChange = os.clock()
	nextSeason()
end)

----------------------------------------------------------------------------------------------
-- TÉLÉPORTATIONS
----------------------------------------------------------------------------------------------
local PLACES: { [string]: CFrame } = {
	palais = CFrame.new(0, 5, 150),
	ville = CFrame.new(0, 4, 330),
	givre = CFrame.new(CC + Vector3.new(0, 4, 70)),
	lac = CFrame.new(LAKE + Vector3.new(0, 4, 0)),
}
TeleportEvent.OnServerEvent:Connect(function(player, name)
	local cf = typeof(name) == "string" and PLACES[name]
	if cf then
		tpTo(player, cf)
	end
end)

----------------------------------------------------------------------------------------------
-- ÉQUIPEMENTS DE VOL (visibles par tout le monde)
----------------------------------------------------------------------------------------------
local function weldTo(torso: BasePart, p: BasePart, model: Model)
	p.Anchored = false
	p.CanCollide = false
	p.Massless = true
	p.CastShadow = true
	local w = Instance.new("WeldConstraint")
	w.Part0 = torso
	w.Part1 = p
	w.Parent = p
	p.Parent = model
end

GearEvent.OnServerEvent:Connect(function(player, kind)
	local ch = player.Character
	if not ch or typeof(kind) ~= "string" then
		return
	end
	local torso = (ch:FindFirstChild("UpperTorso") or ch:FindFirstChild("Torso")) :: BasePart?
	if not torso then
		return
	end
	local old = ch:FindFirstChild("AisamGear")
	if old then
		old:Destroy()
	end
	if kind == "aucun" then
		return
	end
	local gear = Instance.new("Model")
	gear.Name = "AisamGear"
	local T = torso.CFrame
	if kind == "ailes" then
		for _, s in { -1, 1 } do
			for k = 0, 7 do
				local len = 2.2 + k * 0.45
				local f = part(WORLD, {
					Size = Vector3.new(0.7, len, 0.08),
					CFrame = T * CFrame.new(s * (0.5 + k * 0.42), 0.6 + len / 2 - k * 0.05, 0.75) * CFrame.Angles(0, 0, s * (-0.5 - k * 0.11)),
					Material = Enum.Material.SmoothPlastic,
					Color = Color3.fromRGB(250, 250, 255),
				})
				weldTo(torso, f, gear)
			end
		end
	elseif kind == "cape" then
		local cape = part(WORLD, { Size = Vector3.new(2.3, 3.6, 0.08), CFrame = T * CFrame.new(0, -0.7, 0.7) * CFrame.Angles(math.rad(12), 0, 0), Material = Enum.Material.Fabric, Color = Color3.fromRGB(168, 16, 30) })
		weldTo(torso, cape, gear)
		local clasp = part(WORLD, { Shape = Enum.PartType.Ball, Size = Vector3.new(0.4, 0.4, 0.4), CFrame = T * CFrame.new(0, 0.9, -0.55), Material = Enum.Material.Metal, Color = GOLD, Reflectance = 0.4 })
		weldTo(torso, clasp, gear)
	elseif kind == "jetpack" then
		local pack = part(WORLD, { Size = Vector3.new(1.8, 2, 0.8), CFrame = T * CFrame.new(0, 0, 0.9), Material = Enum.Material.Metal, Color = Color3.fromRGB(30, 33, 40), Reflectance = 0.15 })
		weldTo(torso, pack, gear)
		for _, s in { -1, 1 } do
			local tube = part(WORLD, {
				Shape = Enum.PartType.Cylinder,
				Size = Vector3.new(2.2, 0.7, 0.7),
				CFrame = T * CFrame.new(s * 0.7, -0.3, 1.2) * CFrame.Angles(0, 0, math.rad(90)),
				Material = Enum.Material.Metal,
				Color = Color3.fromRGB(160, 168, 178),
				Reflectance = 0.3,
			})
			weldTo(torso, tube, gear)
			local fire = Instance.new("Fire")
			fire.Color = Color3.fromRGB(110, 210, 255)
			fire.SecondaryColor = Color3.fromRGB(255, 255, 255)
			fire.Size = 2
			fire.Heat = -12
			fire.Enabled = false
			fire.Name = "Flamme"
			fire.Parent = tube
		end
	end
	gear.Parent = ch
end)

----------------------------------------------------------------------------------------------
-- JOUEURS : pièces d'or
----------------------------------------------------------------------------------------------
Players.PlayerAdded:Connect(function(player)
	local ls = Instance.new("Folder")
	ls.Name = "leaderstats"
	ls.Parent = player
	local coins = Instance.new("IntValue")
	coins.Name = "Pièces"
	coins.Value = 100
	coins.Parent = ls
	task.spawn(function()
		while player.Parent do
			task.wait(60)
			coins.Value += 10
		end
	end)
end)


----------------------------------------------------------------------------------------------
-- ZONE LOISIRS (à l'ouest) : le dossier Workspace › Loisirs se modifie directement dans Studio
----------------------------------------------------------------------------------------------
local loisirs = workspace:FindFirstChild("Loisirs")
if loisirs then
	local panneau = loisirs:FindFirstChild("Panneau")
	if panneau and panneau:IsA("BasePart") then
		local bb = Instance.new("BillboardGui")
		bb.Size = UDim2.fromOffset(260, 60)
		bb.StudsOffset = Vector3.new(0, 6, 0)
		bb.MaxDistance = 400
		bb.Parent = panneau
		local t = Instance.new("TextLabel")
		t.Size = UDim2.fromScale(1, 1)
		t.BackgroundTransparency = 1
		t.Text = "🎡 Zone Loisirs"
		t.TextScaled = true
		t.Font = Enum.Font.GothamBlack
		t.TextColor3 = Color3.fromRGB(255, 205, 90)
		t.TextStrokeTransparency = 0.3
		t.Parent = bb
	end
	-- invite au point d'apparition pour y aller directement
	local go = part(WORLD, { Size = Vector3.new(4, 4, 1), CFrame = CFrame.new(10, 2.5, 150), Material = Enum.Material.Neon, Color = Color3.fromRGB(255, 120, 200) })
	prompt(go, "Y aller", "🎡 Zone Loisirs", function(pl)
		tpTo(pl, CFrame.new(-420, 4, 60))
	end)
end

workspace:SetAttribute("AisamPret", true)
print("[AISAM] Monde construit : palais, ville, intérieurs, Royaume de Givre, saisons.")
