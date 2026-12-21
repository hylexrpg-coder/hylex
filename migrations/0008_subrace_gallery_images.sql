-- Imagens iniciais para a galeria de sub-raças (arquivos estáticos do próprio Worker).
-- Fotos personalizadas enviadas pelos jogadores/Mestre continuam armazenadas no R2.
UPDATE race_subraces SET image_url='/race-art/elf-high.webp' WHERE id IN ('sr-elf-high','sr-elf-lunar');
UPDATE race_subraces SET image_url='/race-art/elf-forest.webp' WHERE id='sr-elf-forest';
UPDATE race_subraces SET image_url='/race-art/dark-elf.webp' WHERE race='Elfo Negro';
UPDATE race_subraces SET image_url='/race-art/giant-stone.webp' WHERE id IN ('sr-giant-stone','sr-giant-ice','sr-giant-storm');
UPDATE race_subraces SET image_url='/race-art/giant-fire.webp' WHERE id='sr-giant-fire';
UPDATE race_subraces SET image_url='/race-art/beast-wolf.webp' WHERE id IN ('sr-beast-canine','sr-beast-fox','sr-beast-ursine');
UPDATE race_subraces SET image_url='/race-art/beast-feline.webp' WHERE id='sr-beast-feline';
UPDATE race_subraces SET image_url='/race-art/beast-avian.webp' WHERE id='sr-beast-avian';
UPDATE race_subraces SET image_url='/race-art/mythic-dragon.webp' WHERE id='sr-beast-reptile';
UPDATE race_subraces SET image_url='/race-art/spirit-elemental.webp' WHERE id='sr-beast-aquatic';
UPDATE race_subraces SET image_url='/race-art/insect-arachnid.webp' WHERE id IN ('sr-insect-arachnid','sr-insect-scorpion');
UPDATE race_subraces SET image_url='/race-art/insect-beetle.webp' WHERE id IN ('sr-insect-beetle','sr-insect-ant','sr-insect-mantis','sr-insect-lepidoptera','sr-insect-other');
UPDATE race_subraces SET image_url='/race-art/dwarf.webp' WHERE race='Anão';
UPDATE race_subraces SET image_url='/race-art/construct-golem.webp' WHERE race='Construto';
UPDATE race_subraces SET image_url='/race-art/spirit-elemental.webp' WHERE race='Espírito';
UPDATE race_subraces SET image_url='/race-art/supernatural-celestial.webp' WHERE id IN ('sr-super-celestial','sr-super-angel');
UPDATE race_subraces SET image_url='/race-art/supernatural-demonic.webp' WHERE id IN ('sr-super-demonic','sr-super-demon');
UPDATE race_subraces SET image_url='/race-art/mythic-dragon.webp' WHERE id IN ('sr-mythic-dragon','sr-mythic-hydra');
UPDATE race_subraces SET image_url='/race-art/supernatural-celestial.webp' WHERE id='sr-mythic-phoenix';
UPDATE race_subraces SET image_url='/race-art/beast-wolf.webp' WHERE id='sr-mythic-kitsune';
UPDATE race_subraces SET image_url='/race-art/beast-avian.webp' WHERE id='sr-mythic-griffin';
UPDATE race_subraces SET image_url='/race-art/construct-golem.webp' WHERE id IN ('sr-mythic-chimera','sr-mythic-other');
