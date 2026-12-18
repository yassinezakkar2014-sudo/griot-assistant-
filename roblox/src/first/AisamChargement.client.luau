-- AISAM pour Roblox — écran de chargement + MUSIQUE D'ATTENTE
-- Tourne en premier (ReplicatedFirst) pendant que le serveur construit le royaume.
--
-- 🎵 Pour mettre TA musique : dans Roblox Studio, ouvre la Toolbox (Boîte à outils) → Audio,
-- choisis une musique gratuite, clic droit → « Copier l'ID de l'élément », puis colle le numéro
-- ci-dessous (ex. "1234567890"). Laisse vide pour la boîte à musique intégrée.
local MUSIQUE_ID = ""
local VOLUME = 0.5

local Players = game:GetService("Players")
local ReplicatedFirst = game:GetService("ReplicatedFirst")
local TweenService = game:GetService("TweenService")
local SoundService = game:GetService("SoundService")

ReplicatedFirst:RemoveDefaultLoadingScreen()
local player = Players.LocalPlayer

local gui = Instance.new("ScreenGui")
gui.Name = "AisamChargement"
gui.IgnoreGuiInset = true
gui.ResetOnSpawn = false
gui.DisplayOrder = 100
gui.Parent = player:WaitForChild("PlayerGui")

local bg = Instance.new("Frame")
bg.Size = UDim2.fromScale(1, 1)
bg.BackgroundColor3 = Color3.fromRGB(10, 14, 30)
bg.BorderSizePixel = 0
bg.Parent = gui
local grad = Instance.new("UIGradient")
grad.Color = ColorSequence.new(Color3.fromRGB(18, 30, 70), Color3.fromRGB(8, 10, 22))
grad.Rotation = 90
grad.Parent = bg

local function label(text, size, y, font, color)
	local t = Instance.new("TextLabel")
	t.AnchorPoint = Vector2.new(0.5, 0.5)
	t.Position = UDim2.fromScale(0.5, y)
	t.Size = UDim2.new(0.9, 0, 0, size + 12)
	t.BackgroundTransparency = 1
	t.Text = text
	t.TextSize = size
	t.Font = font
	t.TextColor3 = color
	t.TextWrapped = true
	t.Parent = bg
	return t
end

local GOLD = Color3.fromRGB(255, 205, 90)
local crown = label("👑", 64, 0.32, Enum.Font.GothamBold, GOLD)
label("ROYAUME AISAM", 40, 0.44, Enum.Font.GothamBlack, GOLD)
local status = label("Le royaume se construit…", 18, 0.53, Enum.Font.GothamMedium, Color3.fromRGB(210, 220, 240))
local note = label("🎵", 22, 0.62, Enum.Font.GothamBold, Color3.fromRGB(150, 220, 255))

-- barre de progression (indicative)
local barBg = Instance.new("Frame")
barBg.AnchorPoint = Vector2.new(0.5, 0.5)
barBg.Position = UDim2.fromScale(0.5, 0.58)
barBg.Size = UDim2.fromOffset(280, 8)
barBg.BackgroundColor3 = Color3.fromRGB(40, 50, 80)
barBg.BorderSizePixel = 0
barBg.Parent = bg
local bar = Instance.new("Frame")
bar.Size = UDim2.fromScale(0, 1)
bar.BackgroundColor3 = GOLD
bar.BorderSizePixel = 0
bar.Parent = barBg
for _, f in ipairs({ barBg, bar }) do
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(1, 0)
	c.Parent = f
end

local TIPS = {
	"Astuce : appuie sur Y pour voler 🪽",
	"Astuce : les portes lumineuses mènent à des intérieurs 🚪",
	"Astuce : le Royaume de Givre est à l'est ❄️",
	"Astuce : la Zone Loisirs est à l'ouest 🎡",
	"Astuce : le Royal Talon t'attend derrière le palais 🛸",
	"Astuce : tu gagnes 10 pièces d'or par minute 💰",
}

----------------------------------------------------------------------------------------------
-- MUSIQUE D'ATTENTE
----------------------------------------------------------------------------------------------
local playing = true
local music = nil

if MUSIQUE_ID ~= "" then
	music = Instance.new("Sound")
	music.Name = "MusiqueAttente"
	music.SoundId = "rbxassetid://" .. MUSIQUE_ID
	music.Looped = true
	music.Volume = VOLUME
	music.Parent = SoundService
	music:Play()
else
	-- Boîte à musique intégrée : une petite mélodie originale jouée note par note
	-- avec un son fourni par Roblox (rien à télécharger).
	local notes = {}
	for i = 1, 6 do
		local s = Instance.new("Sound")
		s.SoundId = "rbxasset://sounds/electronicpingshort.wav"
		s.Volume = VOLUME * 0.6
		s.Parent = SoundService
		notes[i] = s
	end
	-- demi-tons par rapport à la note de base (gamme pentatonique), 0 = silence
	local MELODIE = {
		12, 16, 19, 24, 19, 16, 14, 0,
		12, 14, 16, 19, 16, 14, 12, 0,
		9, 12, 16, 21, 19, 16, 14, 12,
		14, 16, 19, 16, 14, 12, 7, 0,
	}
	local BASSE = { 0, 0, 5, 7 }
	local voice = 0
	local function jouer(semi, vol)
		voice = voice % #notes + 1
		local s = notes[voice]
		s.PlaybackSpeed = 0.5 * 2 ^ (semi / 12)
		s.Volume = vol
		s.TimePosition = 0
		s:Play()
	end
	task.spawn(function()
		local step = 0
		while playing do
			local semi = MELODIE[step % #MELODIE + 1]
			if semi ~= 0 then jouer(semi, VOLUME * 0.55) end
			if step % 8 == 0 then jouer(BASSE[math.floor(step / 8) % #BASSE + 1], VOLUME * 0.35) end
			step = step + 1
			task.wait(0.28)
		end
	end)
end

----------------------------------------------------------------------------------------------
-- attente du monde
----------------------------------------------------------------------------------------------
local t0 = os.clock()
local tipIndex = 0
while true do
	local ready = workspace:GetAttribute("AisamPret") == true and game:IsLoaded()
	local elapsed = os.clock() - t0
	if ready or elapsed > 90 then break end
	bar.Size = UDim2.fromScale(math.min(0.95, elapsed / 25), 1)
	crown.Rotation = math.sin(elapsed * 2) * 8
	note.Text = (math.floor(elapsed * 2) % 2 == 0) and "🎵" or "🎶"
	local idx = math.floor(elapsed / 4) % #TIPS + 1
	if idx ~= tipIndex then
		tipIndex = idx
		status.Text = TIPS[idx]
	end
	task.wait(0.05)
end

status.Text = "Bienvenue dans le royaume ✨"
bar.Size = UDim2.fromScale(1, 1)
task.wait(1.2)

-- fondu de l'écran et de la musique
local info = TweenInfo.new(1.5)
TweenService:Create(bg, info, { BackgroundTransparency = 1 }):Play()
for _, d in ipairs(bg:GetDescendants()) do
	if d:IsA("TextLabel") then
		TweenService:Create(d, info, { TextTransparency = 1 }):Play()
	elseif d:IsA("Frame") then
		TweenService:Create(d, info, { BackgroundTransparency = 1 }):Play()
	end
end
if music then TweenService:Create(music, TweenInfo.new(3), { Volume = 0 }):Play() end
task.wait(3)
playing = false
if music then music:Stop() end
gui:Destroy()
