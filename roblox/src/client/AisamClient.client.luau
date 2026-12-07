-- AISAM pour Roblox — côté joueur : vol (ailes / cape / jet-pack), acrobaties, effets de saison
-- (neige, feuilles, pétales), boutons à l'écran (ordinateur, téléphone, manette).
-- Y : voler · Espace / C : monter / descendre · Maj : vitesse · X : tonneau
-- Manette : Y voler · R2 / L2 monter / descendre · L3 vitesse · X tonneau
local Players = game:GetService("Players")
local RS = game:GetService("ReplicatedStorage")
local UIS = game:GetService("UserInputService")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")

local player = Players.LocalPlayer
local remotes = RS:WaitForChild("AisamRemotes")
local GearEvent = remotes:WaitForChild("Gear") :: RemoteEvent
local SeasonEvent = remotes:WaitForChild("NextSeason") :: RemoteEvent
local TeleportEvent = remotes:WaitForChild("Teleport") :: RemoteEvent
local ToastEvent = remotes:WaitForChild("Toast") :: RemoteEvent
local seasonValue = RS:WaitForChild("Season") :: StringValue

----------------------------------------------------------------------------------------------
-- interface
----------------------------------------------------------------------------------------------
local gui = Instance.new("ScreenGui")
gui.Name = "AisamUI"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = false
gui.Parent = player:WaitForChild("PlayerGui")

local function corner(o: GuiObject, r: number)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, r)
	c.Parent = o
end

local seasonTag = Instance.new("TextLabel")
seasonTag.Size = UDim2.fromOffset(130, 30)
seasonTag.Position = UDim2.fromOffset(12, 12)
seasonTag.BackgroundColor3 = Color3.fromRGB(20, 24, 34)
seasonTag.BackgroundTransparency = 0.25
seasonTag.TextColor3 = Color3.new(1, 1, 1)
seasonTag.Font = Enum.Font.GothamBold
seasonTag.TextSize = 15
seasonTag.Parent = gui
corner(seasonTag, 10)

local toastLabel = Instance.new("TextLabel")
toastLabel.AnchorPoint = Vector2.new(0.5, 0)
toastLabel.Position = UDim2.new(0.5, 0, 0, 60)
toastLabel.Size = UDim2.fromOffset(520, 40)
toastLabel.BackgroundColor3 = Color3.fromRGB(20, 24, 34)
toastLabel.BackgroundTransparency = 0.2
toastLabel.TextColor3 = Color3.new(1, 1, 1)
toastLabel.Font = Enum.Font.GothamMedium
toastLabel.TextSize = 15
toastLabel.TextWrapped = true
toastLabel.Visible = false
toastLabel.Parent = gui
corner(toastLabel, 12)
local toastId = 0
local function toast(text: string)
	toastId += 1
	local id = toastId
	toastLabel.Text = text
	toastLabel.Visible = true
	task.delay(4, function()
		if id == toastId then
			toastLabel.Visible = false
		end
	end)
end
ToastEvent.OnClientEvent:Connect(toast)

local panel = Instance.new("Frame")
panel.AnchorPoint = Vector2.new(1, 0.5)
panel.Position = UDim2.new(1, -12, 0.45, 0)
panel.Size = UDim2.fromOffset(150, 0)
panel.AutomaticSize = Enum.AutomaticSize.Y
panel.BackgroundTransparency = 1
panel.Parent = gui
local layout = Instance.new("UIListLayout")
layout.Padding = UDim.new(0, 6)
layout.Parent = panel

local function button(parent: Instance, text: string, fn: () -> ()): TextButton
	local b = Instance.new("TextButton")
	b.Size = UDim2.new(1, 0, 0, 34)
	b.BackgroundColor3 = Color3.fromRGB(28, 34, 48)
	b.BackgroundTransparency = 0.15
	b.TextColor3 = Color3.new(1, 1, 1)
	b.Font = Enum.Font.GothamBold
	b.TextSize = 14
	b.Text = text
	b.AutoButtonColor = true
	b.Parent = parent
	corner(b, 10)
	b.Activated:Connect(fn)
	return b
end

----------------------------------------------------------------------------------------------
-- VOL
----------------------------------------------------------------------------------------------
local gearKind = "ailes"
local flying = false
local roll = 0
local mobileUp, mobileDown = false, false
local att: Attachment?, lv: LinearVelocity?, ao: AlignOrientation?, trail: Trail?

local function charParts()
	local ch = player.Character
	if not ch then
		return nil, nil, nil
	end
	return ch, ch:FindFirstChildOfClass("Humanoid"), ch:FindFirstChild("HumanoidRootPart") :: BasePart?
end

local function setFlames(on: boolean)
	local ch = player.Character
	local gear = ch and ch:FindFirstChild("AisamGear")
	if not gear then
		return
	end
	for _, f in gear:GetDescendants() do
		if f:IsA("Fire") then
			f.Enabled = on
		end
	end
end

local upDownFrame: Frame

local function stopFly()
	flying = false
	if trail and trail.Attachment1 then
		trail.Attachment1:Destroy()
	end
	for _, o in { att, lv, ao, trail } do
		if o then
			(o :: Instance):Destroy()
		end
	end
	att, lv, ao, trail = nil, nil, nil, nil
	local _, hum = charParts()
	if hum then
		hum.PlatformStand = false
		hum:ChangeState(Enum.HumanoidStateType.GettingUp)
	end
	setFlames(false)
	upDownFrame.Visible = false
end

local function startFly()
	local ch, hum, root = charParts()
	if not (ch and hum and root) or hum.Health <= 0 then
		return
	end
	if hum.SeatPart then
		toast("Lève-toi d'abord pour voler.")
		return
	end
	if not ch:FindFirstChild("AisamGear") then
		GearEvent:FireServer(gearKind)
	end
	flying = true
	hum.PlatformStand = true
	local a = Instance.new("Attachment")
	a.Parent = root
	local v = Instance.new("LinearVelocity")
	v.Attachment0 = a
	v.MaxForce = math.huge
	v.RelativeTo = Enum.ActuatorRelativeTo.World
	v.VelocityConstraintMode = Enum.VelocityConstraintMode.Vector
	v.VectorVelocity = Vector3.new(0, 30, 0)
	v.Parent = root
	local o = Instance.new("AlignOrientation")
	o.Attachment0 = a
	o.Mode = Enum.OrientationAlignmentMode.OneAttachment
	o.MaxTorque = math.huge
	o.Responsiveness = 18
	o.CFrame = root.CFrame
	o.Parent = root
	-- traînée lumineuse
	local a2 = Instance.new("Attachment")
	a2.Position = Vector3.new(0, -1.5, 0)
	a2.Parent = root
	local tr = Instance.new("Trail")
	tr.Attachment0 = a
	tr.Attachment1 = a2
	tr.Lifetime = 0.6
	tr.LightEmission = 1
	tr.Transparency = NumberSequence.new(0.3, 1)
	tr.Color = ColorSequence.new(gearKind == "cape" and Color3.fromRGB(255, 120, 120) or gearKind == "jetpack" and Color3.fromRGB(110, 210, 255) or Color3.new(1, 1, 1))
	tr.Parent = root
	att, lv, ao, trail = a, v, o, tr
	task.delay(0.3, function()
		if flying then
			setFlames(true)
		end
	end)
	toast("Tu voles ! Espace / C : monter / descendre · Maj : vitesse · X : tonneau · Y : atterrir")
end

local function toggleFly()
	if flying then
		stopFly()
	else
		startFly()
	end
end

local function barrelRoll()
	if flying and roll == 0 then
		roll = 0.001
	end
end

player.CharacterAdded:Connect(function()
	if flying then
		flying = false
		att, lv, ao, trail = nil, nil, nil, nil
		upDownFrame.Visible = false
	end
end)

RunService.RenderStepped:Connect(function(dt)
	if not flying then
		return
	end
	local _, hum, root = charParts()
	if not (hum and root and lv and ao) or hum.Health <= 0 then
		stopFly()
		return
	end
	local move = hum.MoveDirection
	local up = (UIS:IsKeyDown(Enum.KeyCode.Space) or UIS:IsGamepadButtonDown(Enum.UserInputType.Gamepad1, Enum.KeyCode.ButtonR2) or mobileUp) and 1 or 0
	local down = (UIS:IsKeyDown(Enum.KeyCode.C) or UIS:IsGamepadButtonDown(Enum.UserInputType.Gamepad1, Enum.KeyCode.ButtonL2) or mobileDown) and 1 or 0
	local fast = UIS:IsKeyDown(Enum.KeyCode.LeftShift) or UIS:IsKeyDown(Enum.KeyCode.RightShift) or UIS:IsGamepadButtonDown(Enum.UserInputType.Gamepad1, Enum.KeyCode.ButtonL3)
	local speed = fast and 140 or 55
	local bob = math.sin(os.clock() * 2) * 0.8
	lv.VectorVelocity = move * speed + Vector3.new(0, (up - down) * speed * 0.6 + bob, 0)
	-- orientation : allongé comme un super-héros quand on file
	local cam = workspace.CurrentCamera
	local flat = Vector3.new(cam.CFrame.LookVector.X, 0, cam.CFrame.LookVector.Z)
	local dir = move.Magnitude > 0.1 and move or (flat.Magnitude > 0.01 and flat.Unit or Vector3.new(0, 0, -1))
	local pitch = move.Magnitude > 0.1 and (fast and 80 or 60) or 0
	if roll > 0 then
		roll += dt * 1.6
		if roll >= 1 then
			roll = 0
		end
	end
	ao.CFrame = CFrame.lookAt(Vector3.zero, dir) * CFrame.Angles(math.rad(-pitch), 0, 0) * CFrame.Angles(0, 0, roll * math.pi * 2)
	-- atterrissage automatique quand on descend près du sol
	if down == 1 then
		local params = RaycastParams.new()
		params.FilterDescendantsInstances = { player.Character :: Instance }
		params.FilterType = Enum.RaycastFilterType.Exclude
		if workspace:Raycast(root.Position, Vector3.new(0, -4, 0), params) then
			stopFly()
			toast("Atterrissage en douceur.")
		end
	end
end)

UIS.InputBegan:Connect(function(input, processed)
	if processed then
		return
	end
	if input.KeyCode == Enum.KeyCode.Y or input.KeyCode == Enum.KeyCode.ButtonY then
		toggleFly()
	elseif input.KeyCode == Enum.KeyCode.X or input.KeyCode == Enum.KeyCode.ButtonX then
		barrelRoll()
	end
end)

----------------------------------------------------------------------------------------------
-- boutons
----------------------------------------------------------------------------------------------
local flyBtn = button(panel, "🪽 Voler (Y)", toggleFly)
flyBtn.BackgroundColor3 = Color3.fromRGB(40, 90, 150)
local function equip(kind: string, label: string)
	gearKind = kind
	GearEvent:FireServer(kind)
	toast(label .. " équipé ! Appuie sur Y pour décoller.")
	if flying then
		task.delay(0.3, function()
			setFlames(kind == "jetpack")
		end)
	end
end
button(panel, "🪽 Ailes", function()
	equip("ailes", "Ailes d'ange")
end)
button(panel, "🦸 Cape", function()
	equip("cape", "Cape royale")
end)
button(panel, "🚀 Jet-pack", function()
	equip("jetpack", "Jet-pack turbo")
end)
button(panel, "🌀 Tonneau (X)", barrelRoll)
button(panel, "🍂 Saison suivante", function()
	SeasonEvent:FireServer()
end)
button(panel, "🏰 Palais", function()
	TeleportEvent:FireServer("palais")
end)
button(panel, "🏙️ Ville", function()
	TeleportEvent:FireServer("ville")
end)
button(panel, "❄️ Royaume de Givre", function()
	TeleportEvent:FireServer("givre")
end)
button(panel, "⛸️ Lac gelé", function()
	TeleportEvent:FireServer("lac")
end)

-- boutons monter / descendre pour téléphone et tablette
upDownFrame = Instance.new("Frame")
upDownFrame.AnchorPoint = Vector2.new(1, 1)
upDownFrame.Position = UDim2.new(1, -180, 1, -30)
upDownFrame.Size = UDim2.fromOffset(80, 170)
upDownFrame.BackgroundTransparency = 1
upDownFrame.Visible = false
upDownFrame.Parent = gui
local function holdButton(text: string, y: number, set: (boolean) -> ())
	local b = Instance.new("TextButton")
	b.Size = UDim2.fromOffset(80, 80)
	b.Position = UDim2.fromOffset(0, y)
	b.BackgroundColor3 = Color3.fromRGB(28, 34, 48)
	b.BackgroundTransparency = 0.2
	b.TextColor3 = Color3.new(1, 1, 1)
	b.Font = Enum.Font.GothamBold
	b.TextSize = 30
	b.Text = text
	b.Parent = upDownFrame
	corner(b, 40)
	b.InputBegan:Connect(function(i)
		if i.UserInputType == Enum.UserInputType.Touch or i.UserInputType == Enum.UserInputType.MouseButton1 then
			set(true)
		end
	end)
	b.InputEnded:Connect(function(i)
		if i.UserInputType == Enum.UserInputType.Touch or i.UserInputType == Enum.UserInputType.MouseButton1 then
			set(false)
		end
	end)
end
holdButton("⬆", 0, function(v)
	mobileUp = v
end)
holdButton("⬇", 90, function(v)
	mobileDown = v
end)
RunService.Heartbeat:Connect(function()
	upDownFrame.Visible = flying and UIS.TouchEnabled
	flyBtn.Text = flying and "🛬 Atterrir (Y)" or "🪽 Voler (Y)"
end)

----------------------------------------------------------------------------------------------
-- SAISONS : flocons, feuilles mortes, pétales autour de la caméra
----------------------------------------------------------------------------------------------
local sky = Instance.new("Part")
sky.Name = "AisamSaisonFx"
sky.Anchored = true
sky.CanCollide = false
sky.CanQuery = false
sky.CanTouch = false
sky.Transparency = 1
sky.Size = Vector3.new(160, 1, 160)
sky.Parent = workspace
local fx = Instance.new("ParticleEmitter")
fx.EmissionDirection = Enum.NormalId.Bottom
fx.Texture = "rbxasset://textures/particles/sparkles_main.dds"
fx.LightInfluence = 1
fx.Parent = sky

local LABEL = { printemps = "🌸 Printemps", ete = "☀️ Été", automne = "🍂 Automne", hiver = "❄️ Hiver" }
local function applySeason(s: string)
	seasonTag.Text = LABEL[s] or s
	fx.Enabled = s ~= "ete"
	if s == "hiver" then
		fx.Color = ColorSequence.new(Color3.new(1, 1, 1))
		fx.Rate = 500
		fx.Size = NumberSequence.new(0.35)
		fx.Speed = NumberRange.new(10, 16)
		fx.Lifetime = NumberRange.new(5, 7)
		fx.SpreadAngle = Vector2.new(15, 15)
		fx.RotSpeed = NumberRange.new(0)
	elseif s == "automne" then
		fx.Color = ColorSequence.new(Color3.fromRGB(216, 106, 26), Color3.fromRGB(180, 60, 20))
		fx.Rate = 90
		fx.Size = NumberSequence.new(0.6)
		fx.Speed = NumberRange.new(4, 7)
		fx.Lifetime = NumberRange.new(8, 10)
		fx.SpreadAngle = Vector2.new(40, 40)
		fx.RotSpeed = NumberRange.new(-180, 180)
	else
		fx.Color = ColorSequence.new(Color3.fromRGB(255, 184, 216))
		fx.Rate = 110
		fx.Size = NumberSequence.new(0.4)
		fx.Speed = NumberRange.new(4, 6)
		fx.Lifetime = NumberRange.new(8, 10)
		fx.SpreadAngle = Vector2.new(40, 40)
		fx.RotSpeed = NumberRange.new(-120, 120)
	end
end
applySeason(seasonValue.Value)
seasonValue.Changed:Connect(function(s)
	applySeason(s)
	toast((LABEL[s] or s) .. " arrive sur le royaume !")
end)
RunService.RenderStepped:Connect(function()
	local cam = workspace.CurrentCamera
	sky.CFrame = CFrame.new(cam.CFrame.Position + Vector3.new(0, 45, 0))
end)

toast("Bienvenue dans AISAM ! Y pour voler · portes lumineuses pour entrer · ❄️ Royaume de Givre à l'est.")
