-- Exemple de loisir : trampoline. Copie-colle ce modèle pour créer les tiens !
local pad = script.Parent
local FORCE = 110
local cooldown = {}
pad.Touched:Connect(function(hit)
	local ch = hit.Parent
	local hum = ch and ch:FindFirstChildOfClass("Humanoid")
	local root = ch and ch:FindFirstChild("HumanoidRootPart")
	if not hum or not root or cooldown[ch] then return end
	cooldown[ch] = true
	local v = root.AssemblyLinearVelocity
	root.AssemblyLinearVelocity = Vector3.new(v.X, FORCE, v.Z)
	task.wait(0.4)
	cooldown[ch] = nil
end)
