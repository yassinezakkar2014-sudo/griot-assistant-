-- AISAM pour Roblox — pilotage du ROYAL TALON (comme la version web)
-- W / S : poussée · A / D : virer · Espace / C : monter / descendre · Maj : boost
-- V : caméra (poursuite / cockpit / cinématique) · L : phares · G : train · R : retour plateforme
-- F : descendre du vaisseau · Téléphone / iPad : joystick + boutons à l'écran
local Players = game:GetService("Players")
local RS = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UIS = game:GetService("UserInputService")
local CAS = game:GetService("ContextActionService")

local player = Players.LocalPlayer
local ev = RS:WaitForChild("RoyalTalon")
local S = 8
local MAX = 220 -- studs/s
local BOOST = 480

local talon, seat, hull, lv, ao = nil, nil, nil, nil, nil
local flying = false
local speed, vy, yaw, roll, pitch = 0, 0, 0, 0, 0
local up, down = 0, 0
local view = 1
local VIEWS = { "Poursuite", "Cockpit", "Cinématique" }
local cineA = 0
local camCF = nil

----------------------------------------------------------------------------------------------
-- HUD
----------------------------------------------------------------------------------------------
local gui = Instance.new("ScreenGui")
gui.Name = "RoyalTalonHUD"
gui.ResetOnSpawn = false
gui.Enabled = false
gui.Parent = player:WaitForChild("PlayerGui")

local panel = Instance.new("Frame")
panel.AnchorPoint = Vector2.new(0.5, 1)
panel.Position = UDim2.new(0.5, 0, 1, -16)
panel.Size = UDim2.fromOffset(520, 92)
panel.BackgroundColor3 = Color3.fromRGB(10, 16, 28)
panel.BackgroundTransparency = 0.2
panel.Parent = gui
local c = Instance.new("UICorner")
c.CornerRadius = UDim.new(0, 14)
c.Parent = panel
local stroke = Instance.new("UIStroke")
stroke.Color = Color3.fromRGB(63, 200, 255)
stroke.Transparency = 0.4
stroke.Parent = panel

local info = Instance.new("TextLabel")
info.BackgroundTransparency = 1
info.Position = UDim2.fromOffset(14, 6)
info.Size = UDim2.new(1, -28, 0, 40)
info.Font = Enum.Font.GothamBold
info.TextSize = 16
info.TextColor3 = Color3.fromRGB(220, 240, 255)
info.TextXAlignment = Enum.TextXAlignment.Left
info.Parent = panel

local row = Instance.new("Frame")
row.BackgroundTransparency = 1
row.Position = UDim2.fromOffset(10, 48)
row.Size = UDim2.new(1, -20, 0, 36)
row.Parent = panel
local lay = Instance.new("UIListLayout")
lay.FillDirection = Enum.FillDirection.Horizontal
lay.Padding = UDim.new(0, 6)
lay.Parent = row

local function btn(text, fn, parent, w)
	local b = Instance.new("TextButton")
	b.Size = UDim2.fromOffset(w or 78, 34)
	b.BackgroundColor3 = Color3.fromRGB(24, 40, 64)
	b.TextColor3 = Color3.new(1, 1, 1)
	b.Font = Enum.Font.GothamBold
	b.TextSize = 13
	b.Text = text
	b.AutoButtonColor = true
	b.Parent = parent or row
	local cc = Instance.new("UICorner")
	cc.CornerRadius = UDim.new(0, 10)
	cc.Parent = b
	if fn then b.Activated:Connect(fn) end
	return b
end

local function leave()
	local ch = player.Character
	local hum = ch and ch:FindFirstChildOfClass("Humanoid")
	if hum then hum.Sit = false; hum.Jump = true end
end
local function cycleView()
	view = view % #VIEWS + 1
end
btn("📷 Caméra", cycleView)
btn("💡 Phares", function() ev:FireServer("phares") end)
btn("⚙️ Train", function() ev:FireServer("train") end)
btn("↩ Plateforme", function() ev:FireServer("plateforme") end, nil, 96)
btn("🚪 Sortir", leave)

-- boutons monter / descendre (tactile)
local side = Instance.new("Frame")
side.BackgroundTransparency = 1
side.AnchorPoint = Vector2.new(1, 1)
side.Position = UDim2.new(1, -16, 1, -130)
side.Size = UDim2.fromOffset(80, 170)
side.Parent = gui
local function hold(text, y, set)
	local b = btn(text, nil, side, 80)
	b.Size = UDim2.fromOffset(80, 80)
	b.Position = UDim2.fromOffset(0, y)
	b.TextSize = 30
	b.InputBegan:Connect(function(i)
		if i.UserInputType == Enum.UserInputType.Touch or i.UserInputType == Enum.UserInputType.MouseButton1 then set(1) end
	end)
	b.InputEnded:Connect(function(i)
		if i.UserInputType == Enum.UserInputType.Touch or i.UserInputType == Enum.UserInputType.MouseButton1 then set(0) end
	end)
end
hold("⬆", 0, function(v) up = v end)
hold("⬇", 90, function(v) down = v end)
side.Visible = UIS.TouchEnabled

----------------------------------------------------------------------------------------------
-- commandes clavier / manette
----------------------------------------------------------------------------------------------
local function action(name, st, input)
	local on = (st == Enum.UserInputState.Begin) and 1 or 0
	if st == Enum.UserInputState.Cancel then on = 0 end
	if name == "TalonUp" then up = on
	elseif name == "TalonDown" then down = on
	elseif on == 1 then
		if name == "TalonView" then cycleView()
		elseif name == "TalonLights" then ev:FireServer("phares")
		elseif name == "TalonGear" then ev:FireServer("train")
		elseif name == "TalonPad" then ev:FireServer("plateforme")
		elseif name == "TalonLeave" then leave() end
	end
	return Enum.ContextActionResult.Sink
end

local function bind()
	local P = Enum.ContextActionPriority.High.Value + 10
	CAS:BindActionAtPriority("TalonUp", action, false, P, Enum.KeyCode.Space, Enum.KeyCode.ButtonR2, Enum.KeyCode.ButtonA)
	CAS:BindActionAtPriority("TalonDown", action, false, P, Enum.KeyCode.C, Enum.KeyCode.LeftControl, Enum.KeyCode.ButtonL2)
	CAS:BindActionAtPriority("TalonView", action, false, P, Enum.KeyCode.V, Enum.KeyCode.ButtonY)
	CAS:BindActionAtPriority("TalonLights", action, false, P, Enum.KeyCode.L)
	CAS:BindActionAtPriority("TalonGear", action, false, P, Enum.KeyCode.G)
	CAS:BindActionAtPriority("TalonPad", action, false, P, Enum.KeyCode.R)
	CAS:BindActionAtPriority("TalonLeave", action, false, P, Enum.KeyCode.F, Enum.KeyCode.ButtonB)
end
local function unbind()
	for _, n in ipairs({ "TalonUp", "TalonDown", "TalonView", "TalonLights", "TalonGear", "TalonPad", "TalonLeave" }) do
		CAS:UnbindAction(n)
	end
end

----------------------------------------------------------------------------------------------
-- vol
----------------------------------------------------------------------------------------------
local function startFlight(s)
	seat = s
	talon = s.Parent
	hull = talon.PrimaryPart
	lv = hull:WaitForChild("Vol")
	ao = hull:WaitForChild("Assiette")
	local _, y = hull.CFrame:ToEulerAnglesYXZ()
	yaw, speed, vy, roll, pitch = y, 0, 0, 0, 0
	flying = true
	camCF = workspace.CurrentCamera.CFrame
	workspace.CurrentCamera.CameraType = Enum.CameraType.Scriptable
	gui.Enabled = true
	bind()
end
local function stopFlight()
	flying = false
	unbind()
	up, down = 0, 0
	gui.Enabled = false
	workspace.CurrentCamera.CameraType = Enum.CameraType.Custom
end

local function damp(a, b, k, dt)
	return a + (b - a) * (1 - math.exp(-k * dt))
end

local params = RaycastParams.new()
params.FilterType = Enum.RaycastFilterType.Exclude
params.IgnoreWater = false

RunService.RenderStepped:Connect(function(dt)
	if not flying or not hull or not hull.Parent then return end
	local throttle = seat.ThrottleFloat -- W/S, joystick, flèches
	local steer = seat.SteerFloat -- A/D
	local fast = UIS:IsKeyDown(Enum.KeyCode.LeftShift) or UIS:IsKeyDown(Enum.KeyCode.RightShift) or UIS:IsGamepadButtonDown(Enum.UserInputType.Gamepad1, Enum.KeyCode.ButtonL3)
	local target = throttle * (fast and BOOST or MAX)
	speed = damp(speed, target, throttle == 0 and 0.8 or 1.4, dt)
	vy = damp(vy, (up - down) * 70, 3, dt)
	yaw = yaw - steer * dt * (0.9 - math.min(0.5, math.abs(speed) / BOOST * 0.5))
	roll = damp(roll, -steer * math.clamp(math.abs(speed) / MAX, 0.2, 1) * 0.45, 3, dt)
	pitch = damp(pitch, math.clamp(vy / 70, -1, 1) * 0.18, 3, dt)

	-- ne pas plonger dans l'eau ni dans le sol
	params.FilterDescendantsInstances = { talon, player.Character }
	local hit = workspace:Raycast(hull.Position, Vector3.new(0, -2000, 0), params)
	if hit then
		local alt = hull.Position.Y - hit.Position.Y
		if alt < 1.5 * S and vy < 0 then vy = 0 end
	end
	if hull.Position.Y > 3000 and vy > 0 then vy = 0 end

	local rot = CFrame.Angles(0, yaw, 0)
	local fwd = rot.LookVector
	lv.VectorVelocity = fwd * speed + Vector3.new(0, vy, 0)
	ao.CFrame = rot * CFrame.Angles(pitch, 0, roll)

	-- caméra
	local cam = workspace.CurrentCamera
	local shipCF = hull.CFrame
	local want
	if view == 1 then
		local back = CFrame.new(hull.Position) * rot * CFrame.new(0, 3.2 * S, 15 * S)
		want = CFrame.lookAt(back.Position, hull.Position + fwd * 6 * S + Vector3.new(0, 1 * S, 0))
	elseif view == 2 then
		local eye = (shipCF * CFrame.new(0, 1.6 * S, -1.9 * S)).Position
		want = CFrame.lookAt(eye, eye + shipCF.LookVector * 100 + Vector3.new(0, -8, 0))
	else
		cineA = cineA + dt * 0.25
		local p = hull.Position + Vector3.new(math.cos(cineA) * 22 * S, 5 * S, math.sin(cineA) * 22 * S)
		want = CFrame.lookAt(p, hull.Position)
	end
	camCF = (view == 2) and want or camCF:Lerp(want, 1 - math.exp(-6 * dt))
	cam.CFrame = camCF
	cam.FieldOfView = damp(cam.FieldOfView, 70 + math.abs(speed) / BOOST * 18, 3, dt)

	local alt = hit and math.floor((hull.Position.Y - hit.Position.Y) * 0.28) or 0
	local cap = math.floor((360 - math.deg(yaw) % 360) % 360)
	info.Text = string.format("🛸 ROYAL TALON   %d km/h   ALT %d m   CAP %d°   %s%s", math.floor(math.abs(speed) * 0.28 * 3.6), alt, cap, VIEWS[view], fast and "   ⚡ BOOST" or "")
end)

local function watch(ch)
	local hum = ch:WaitForChild("Humanoid")
	hum.Seated:Connect(function(active, s)
		if active and s and s.Name == "SiegePilote" and s.Parent and s.Parent.Name == "RoyalTalon" then
			startFlight(s)
		elseif flying then
			stopFlight()
		end
	end)
	hum.Died:Connect(function()
		if flying then stopFlight() end
	end)
end
if player.Character then task.spawn(watch, player.Character) end
player.CharacterAdded:Connect(watch)
