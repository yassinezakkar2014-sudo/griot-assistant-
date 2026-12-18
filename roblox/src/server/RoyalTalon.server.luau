-- AISAM pour Roblox — LE ROYAL TALON (même modèle que la version web) :
-- coque blindée gris acier, pont en plaques, verrière bulle, cellules d'énergie bleues,
-- plumes métalliques en éventail, crête dorsale, tuyères. Avant = -Z.
-- Plateforme royale derrière le palais. Pilotage : voir RoyalTalonClient.
local Players = game:GetService("Players")
local RS = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local S = 8 -- studs par unité du modèle web (≈ 100 studs de long)
local PAD = Vector3.new(0, 0, -260)
local PAD_TOP = 1
local LIFT = 1.45 * S -- hauteur de l'origine du modèle au-dessus du sol (train sorti)

local HULL = Color3.fromRGB(65, 69, 78)
local PLATE = Color3.fromRGB(92, 97, 108)
local DARK = Color3.fromRGB(21, 23, 28)
local RIB = Color3.fromRGB(154, 160, 170)
local ACCENT = Color3.fromRGB(63, 200, 255)
local ENGINE = Color3.fromRGB(42, 157, 255)

local model = Instance.new("Model")
model.Name = "RoyalTalon"

local function V(x, y, z)
	return Vector3.new(x * S, y * S, z * S)
end

local parts = {}
local function piece(name, size, cf, color, material, opts)
	opts = opts or {}
	local p = Instance.new(opts.class or "Part")
	p.Name = name
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = material
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.CanCollide = opts.collide == true
	p.CastShadow = true
	if opts.reflect then p.Reflectance = opts.reflect end
	if opts.transparency then p.Transparency = opts.transparency end
	if opts.shape then p.Shape = opts.shape end
	if opts.ellipsoid then
		local m = Instance.new("SpecialMesh")
		m.MeshType = Enum.MeshType.Sphere
		m.Parent = p
	end
	p.Parent = model
	table.insert(parts, p)
	return p
end
local function at(x, y, z, rx, ry, rz)
	return CFrame.new(V(x, y, z)) * CFrame.Angles(rx or 0, ry or 0, rz or 0)
end
local function box(name, sx, sy, sz, cf, color, material, opts)
	return piece(name, V(sx, sy, sz), cf, color, material, opts)
end

-- coque principale (ellipsoïde aplati et allongé) — c'est la pièce racine
local hull = box("Coque", 6.8, 1.9, 12.2, at(0, 0.9, 0), HULL, Enum.Material.Metal, { ellipsoid = true, collide = true, reflect = 0.08 })
-- pont supérieur en plaques superposées
box("Pont", 5, 1.5, 8.6, at(0, 1.25, 0.8), PLATE, Enum.Material.Metal, { ellipsoid = true, reflect = 0.1 })
local lightsList = {}
for _, s in ipairs({ -1, 1 }) do
	for k = 0, 3 do
		box("Plaque", 1.5, 0.12, 1.25, at(s * 1.35, 1.55 - k * 0.04, -0.6 + k * 1.25, 0, 0, s * -0.32), (k % 2 == 1) and PLATE or HULL, Enum.Material.DiamondPlate, { reflect = 0.05 })
		table.insert(lightsList, box("Feu", 0.5, 0.04, 0.08, at(s * 1.2, 1.66 - k * 0.04, -1.1 + k * 1.25, 0, 0, s * -0.32), ACCENT, Enum.Material.Neon))
	end
	-- proue : plaques en coin
	box("Proue", 1.9, 0.38, 3.2, at(s * 1.35, 0.95, -4.3, 0, s * 0.42, s * 0.12), PLATE, Enum.Material.Metal, { reflect = 0.1 })
	table.insert(lightsList, box("Feu", 0.06, 0.06, 2.6, at(s * 1.95, 1.18, -4.1, 0, s * 0.42, 0), ACCENT, Enum.Material.Neon))
end
box("Nez", 1.4, 0.3, 1.6, at(0, 0.55, -5.3, 0.25, 0, 0), DARK, Enum.Material.Metal)

-- verrière bulle panoramique + bord chromé
box("Verriere", 2.3, 2.0, 4.1, at(0, 1.6, -2.0), Color3.fromRGB(12, 24, 36), Enum.Material.Glass, { ellipsoid = true, transparency = 0.55, reflect = 0.35 })
box("BordVerriere", 2.4, 0.08, 4.2, at(0, 1.6, -2.0), RIB, Enum.Material.Metal, { ellipsoid = true, reflect = 0.4 })

-- cellules d'énergie latérales (panneaux bleus électriques) + nervures
local energy = {}
for _, s in ipairs({ -1, 1 }) do
	local ry = s * 0.07
	box("Caisson", 1.1, 1.15, 6.6, at(s * 3.2, 0.7, -0.7, 0, ry, 0), DARK, Enum.Material.Metal)
	table.insert(energy, box("Energie", 0.14, 0.8, 6.0, at(s * 3.78, 0.85, -0.75, 0, ry, 0), Color3.fromRGB(30, 120, 255), Enum.Material.Neon))
	table.insert(energy, box("Energie", 0.12, 0.42, 5.2, at(s * 3.72, 0.12, -0.7, 0, ry, 0), Color3.fromRGB(30, 120, 255), Enum.Material.Neon))
	for k = 0, 7 do
		box("Nervure", 0.2, 1.35, 0.08, at(s * 3.82, 0.55, -3.6 + k * 0.82, 0, ry, 0), RIB, Enum.Material.Metal, { reflect = 0.3 })
	end
	box("Nervure", 0.22, 0.08, 6.4, at(s * 3.82, 1.27, -0.75, 0, ry, 0), RIB, Enum.Material.Metal, { reflect = 0.3 })
	box("Nervure", 0.22, 0.08, 6.4, at(s * 3.8, -0.15, -0.75, 0, ry, 0), RIB, Enum.Material.Metal, { reflect = 0.3 })
end

-- plumes en éventail (deux rangées par côté), de l'extérieur vers l'arrière
for _, s in ipairs({ -1, 1 }) do
	local cx, cz = s * 1.1, 1.6
	for row = 0, 1 do
		local n = (row == 1) and 13 or 17
		for i = 0, n - 1 do
			local th = -0.25 + (i / (n - 1)) * 1.75
			local d = Vector3.new(s * math.cos(th), 0, math.sin(th))
			local len = ((row == 1) and 2.0 or 3.1) * (1 - math.abs(i / (n - 1) - 0.45) * 0.35)
			local r = ((row == 1) and 2.9 or 3.3) + len / 2
			local pos = V(cx + d.X * r, 1.05 + row * 0.22 + (1 - math.abs(th - 0.6)) * 0.15, cz + d.Z * r)
			local cf = CFrame.lookAt(pos, pos + d) * CFrame.Angles(0.22 + row * 0.1, 0, 0)
			piece("Plume", V(0.18, 0.05, len), cf, (row == 1) and HULL or PLATE, Enum.Material.Metal, { reflect = 0.15 })
		end
	end
end

-- crête dorsale de pointes
for k = 0, 4 do
	box("Crete", 0.12, 0.12, 1.4 - k * 0.15, at(0, 2.05 + k * 0.02, 1.2 + k * 0.7, -0.4, 0, 0), PLATE, Enum.Material.Metal, { reflect = 0.2 })
end

-- bloc moteur arrière + tuyères + flammes
box("BlocMoteur", 2.8, 0.95, 1.4, at(0, 0.85, 5.7), DARK, Enum.Material.Metal)
local glows, flames = {}, {}
for _, x in ipairs({ -0.75, 0.75 }) do
	box("Tuyere", 0.5, 0.96, 0.96, at(x, 0.85, 6.3, 0, math.rad(90), 0), RIB, Enum.Material.Metal, { shape = Enum.PartType.Cylinder, reflect = 0.3 })
	local g = box("Reacteur", 0.05, 0.72, 0.72, at(x, 0.85, 6.57, 0, math.rad(90), 0), Color3.fromRGB(10, 14, 24), Enum.Material.Neon, { shape = Enum.PartType.Cylinder })
	local fl = Instance.new("ParticleEmitter")
	fl.Texture = "rbxasset://textures/particles/sparkles_main.dds"
	fl.EmissionDirection = Enum.NormalId.Left -- vers l'arrière (+Z)
	fl.Color = ColorSequence.new(Color3.fromRGB(150, 220, 255), Color3.fromRGB(40, 120, 255))
	fl.LightEmission = 1
	fl.Size = NumberSequence.new({ NumberSequenceKeypoint.new(0, 3.5), NumberSequenceKeypoint.new(1, 0.4) })
	fl.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.1), NumberSequenceKeypoint.new(1, 1) })
	fl.Lifetime = NumberRange.new(0.25, 0.4)
	fl.Speed = NumberRange.new(60, 80)
	fl.Rate = 160
	fl.SpreadAngle = Vector2.new(4, 4)
	fl.Enabled = false
	fl.Parent = g
	local li = Instance.new("PointLight")
	li.Color = ENGINE
	li.Range = 30
	li.Brightness = 0
	li.Parent = g
	table.insert(glows, g)
	table.insert(flames, { fl, li })
end

-- train d'atterrissage (3 jambes + patins)
local gear = {}
for _, g in ipairs({ { 0, -4.2 }, { -2.4, 2.6 }, { 2.4, 2.6 } }) do
	table.insert(gear, box("Train", 0.25, 1.3, 0.25, at(g[1], -0.7, g[2]), RIB, Enum.Material.Metal, { shape = Enum.PartType.Block }))
	table.insert(gear, box("Patin", 0.8, 0.12, 1.1, at(g[1], -1.39, g[2]), DARK, Enum.Material.Metal, { collide = true }))
end

-- poste de pilotage : siège, console en arc lumineuse
local seat = Instance.new("VehicleSeat")
seat.Name = "SiegePilote"
seat.Size = Vector3.new(4, 1, 4)
seat.CFrame = CFrame.new(V(0, 1.88, -1.6))
seat.Color = Color3.fromRGB(21, 22, 27)
seat.Material = Enum.Material.Fabric
seat.MaxSpeed = 0
seat.Torque = 0
seat.HeadsUpDisplay = false
seat.CanCollide = false
seat.Parent = model
table.insert(parts, seat)
box("Console", 1.6, 0.18, 0.4, at(0, 2.02, -2.4, -0.3, 0, 0), DARK, Enum.Material.Metal)
table.insert(lightsList, box("Feu", 1.5, 0.03, 0.05, at(0, 2.12, -2.45, -0.3, 0, 0), ACCENT, Enum.Material.Neon))

-- assemblage : tout soudé à la coque
model.PrimaryPart = hull
for _, p in ipairs(parts) do
	if p ~= hull then
		local w = Instance.new("WeldConstraint")
		w.Part0 = hull
		w.Part1 = p
		w.Parent = p
		p.Massless = true
		p.Anchored = false
	end
end
hull.Anchored = true

-- commandes physiques (pilotées par le client propriétaire)
local att = Instance.new("Attachment")
att.Name = "Centre"
att.Parent = hull
local lv = Instance.new("LinearVelocity")
lv.Name = "Vol"
lv.Attachment0 = att
lv.RelativeTo = Enum.ActuatorRelativeTo.World
lv.MaxForce = math.huge
lv.VectorVelocity = Vector3.zero
lv.Enabled = false
lv.Parent = hull
local ao = Instance.new("AlignOrientation")
ao.Name = "Assiette"
ao.Mode = Enum.OrientationAlignmentMode.OneAttachment
ao.Attachment0 = att
ao.MaxTorque = math.huge
ao.Responsiveness = 25
ao.Enabled = false
ao.Parent = hull

local parkCF = CFrame.new(PAD + Vector3.new(0, PAD_TOP + LIFT, 0))
model:PivotTo(parkCF)
model.Parent = workspace

-- plateforme royale (cercle, anneau lumineux, marquages)
local padFolder = Instance.new("Folder")
padFolder.Name = "PlateformeRoyale"
padFolder.Parent = workspace
local function padPart(size, cf, color, mat)
	local p = Instance.new("Part")
	p.Anchored = true
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = mat
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Parent = padFolder
	return p
end
local Z90 = CFrame.Angles(0, 0, math.rad(90))
padPart(Vector3.new(1, 150, 150), CFrame.new(PAD + Vector3.new(0, 0.5, 0)) * Z90, Color3.fromRGB(46, 50, 58), Enum.Material.Concrete).Shape = Enum.PartType.Cylinder
padPart(Vector3.new(1.06, 140, 140), CFrame.new(PAD + Vector3.new(0, 0.5, 0)) * Z90, ACCENT, Enum.Material.Neon).Shape = Enum.PartType.Cylinder
padPart(Vector3.new(1.12, 136, 136), CFrame.new(PAD + Vector3.new(0, 0.5, 0)) * Z90, Color3.fromRGB(56, 60, 70), Enum.Material.Concrete).Shape = Enum.PartType.Cylinder
for a = 0, 7 do
	local ang = a / 8 * math.pi * 2
	padPart(Vector3.new(3, 0.2, 18), CFrame.new(PAD + Vector3.new(math.cos(ang) * 55, 1.1, math.sin(ang) * 55)) * CFrame.Angles(0, -ang + math.pi / 2, 0), Color3.fromRGB(255, 205, 90), Enum.Material.Neon)
end
-- chemin depuis le palais
padPart(Vector3.new(16, 0.4, 110), CFrame.new(0, 0.2, -130), Color3.fromRGB(235, 232, 225), Enum.Material.Marble)

-- borne d'embarquement
local borne = padPart(Vector3.new(3, 6, 3), CFrame.new(PAD + Vector3.new(-60, 3.5, 0)), DARK, Enum.Material.Metal)
local holo = padPart(Vector3.new(2.6, 0.3, 2.6), CFrame.new(PAD + Vector3.new(-60, 6.7, 0)), ACCENT, Enum.Material.Neon)
holo.CanCollide = false

----------------------------------------------------------------------------------------------
-- pilotage
----------------------------------------------------------------------------------------------
local ev = Instance.new("RemoteEvent")
ev.Name = "RoyalTalon"
ev.Parent = RS

local state = { lights = true, gear = true }
local function setLights(on)
	state.lights = on
	for _, p in ipairs(lightsList) do
		p.Color = on and ACCENT or Color3.fromRGB(10, 14, 20)
	end
end
local function setGear(down)
	state.gear = down
	for _, p in ipairs(gear) do
		p.Transparency = down and 0 or 1
		p.CanCollide = down and p.Name == "Patin"
	end
end
local function setEngines(on)
	for _, g in ipairs(glows) do
		g.Color = on and ENGINE or Color3.fromRGB(10, 14, 24)
	end
	for _, f in ipairs(flames) do
		f[1].Enabled = on
		f[2].Brightness = on and 4 or 0
	end
end

local pilot = nil
local function board(player)
	local ch = player.Character
	local hum = ch and ch:FindFirstChildOfClass("Humanoid")
	if not hum or seat.Occupant then return end
	ch:PivotTo(seat.CFrame + Vector3.new(0, 3, 0))
	task.wait(0.1)
	seat:Sit(hum)
end

local pr = Instance.new("ProximityPrompt")
pr.ActionText = "Piloter"
pr.ObjectText = "🛸 Royal Talon"
pr.MaxActivationDistance = 16
pr.RequiresLineOfSight = false
pr.HoldDuration = 0.3
pr.Parent = borne
pr.Triggered:Connect(board)

-- raccourci depuis le point d'apparition
local go = Instance.new("Part")
go.Anchored = true
go.Size = Vector3.new(4, 4, 1)
go.CFrame = CFrame.new(-10, 2.5, 150)
go.Material = Enum.Material.Neon
go.Color = ACCENT
go.Parent = workspace
local pr2 = pr:Clone()
pr2.ActionText = "Y aller"
pr2.HoldDuration = 0
pr2.Parent = go
pr2.Triggered:Connect(function(player)
	local ch = player.Character
	if ch then ch:PivotTo(CFrame.new(PAD + Vector3.new(-70, 5, 0))) end
end)

seat:GetPropertyChangedSignal("Occupant"):Connect(function()
	local hum = seat.Occupant
	if hum then
		local player = Players:GetPlayerFromCharacter(hum.Parent)
		pilot = player
		hull.Anchored = false
		lv.VectorVelocity = Vector3.zero
		ao.CFrame = hull.CFrame.Rotation
		lv.Enabled = true
		ao.Enabled = true
		if player then
			pcall(function() hull:SetNetworkOwner(player) end)
		end
		setEngines(true)
	else
		-- le pilote descend : le vaisseau reste en vol stationnaire (ou posé), le pilote est déposé au sol
		local who = pilot
		pilot = nil
		lv.Enabled = false
		ao.Enabled = false
		local cf = hull.CFrame
		local _, yaw = cf:ToEulerAnglesYXZ()
		hull.Anchored = true
		hull.CFrame = CFrame.new(cf.Position) * CFrame.Angles(0, yaw, 0)
		setEngines(false)
		if who and who.Character then
			local side = hull.CFrame * Vector3.new(-6 * S, 0, 0)
			local params = RaycastParams.new()
			params.FilterDescendantsInstances = { model, who.Character }
			params.FilterType = Enum.RaycastFilterType.Exclude
			local hit = workspace:Raycast(side + Vector3.new(0, 50, 0), Vector3.new(0, -2000, 0), params)
			local y = hit and hit.Position.Y or 2
			who.Character:PivotTo(CFrame.new(side.X, y + 4, side.Z))
		end
	end
end)

ev.OnServerEvent:Connect(function(player, what)
	if player ~= pilot then return end
	if what == "phares" then
		setLights(not state.lights)
	elseif what == "train" then
		setGear(not state.gear)
	elseif what == "plateforme" then
		lv.VectorVelocity = Vector3.zero
		hull.CFrame = parkCF
		setGear(true)
	end
end)

-- pulsation des cellules d'énergie
task.spawn(function()
	local t = 0
	while true do
		t = t + 0.1
		local k = 0.5 + 0.5 * math.sin(t * 2.2)
		for i, p in ipairs(energy) do
			local kk = 0.5 + 0.5 * math.sin(t * 2.2 + i)
			p.Color = Color3.fromRGB(20 + 30 * k, 90 + 60 * kk, 255)
		end
		task.wait(0.1)
	end
end)

print("[AISAM] Royal Talon prêt sur la plateforme royale.")
