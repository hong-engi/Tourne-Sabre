-- Horizontal PNG sheet -> layered .aseprite with one frame per cell.
-- Called by tools/pixel/pixel.py: aseprite -b --script-param k=v ... --script this.lua
local p = app.params
local w, h, count = tonumber(p.w), tonumber(p.h), tonumber(p.frames)
local duration = tonumber(p.duration) / 1000
local sheet = Image{ fromFile = p.sheet }
local sprite = Sprite(w, h, ColorMode.RGB)
local layer = sprite.layers[1]
layer.name = p.layer or "pixel"
for i = 1, count do
  if i > 1 then sprite:newEmptyFrame(i) end
  local cell = Image(w, h, ColorMode.RGB)
  cell:drawImage(sheet, Point(-(i - 1) * w, 0))
  sprite:newCel(layer, i, cell, Point(0, 0))
  sprite.frames[i].duration = duration
end
-- Load the sheet's own colors as the editing palette (keeps hand edits inside it).
pcall(function()
  app.command.ColorQuantization{ ui = false, withAlpha = false, maxColors = 256 }
end)
sprite:saveAs(p.out)
