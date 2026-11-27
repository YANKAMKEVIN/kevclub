# Kevclub : écrit art/prompts/*.txt pour la génération d'images (Codex).
# Usage : cd art && python3 ecrire_prompts.py && ./tout.sh && ./convertir.sh
import os
os.makedirs("prompts", exist_ok=True)
ADN = """PROJET : « Kevclub », jeu vidéo ORIGINAL de gestion de club de football, pour téléphone et ordinateur. Les clubs, joueurs, stades et compétitions sont FICTIFS : ne reprends aucun logo, maillot, club, joueur, sponsor ou stade réel.

STYLE VERROUILLÉ (identique pour toutes les images) : illustration peinte à la gouache, digne d'une affiche de football européenne des années 1970 rééditée par un grand studio de jeu : coups de pinceau visibles, grain de papier crème, palette vert gazon profond (#1f5a3d), nuit verte (#0c2219), crème (#f3ead7), encre (#1b2430), rouge brique (#b8322a) et or (#d9a531). Lumière chaude et cinématographique, ambiance émouvante. Visages simplifiés et stylisés. Pas de texte, pas de lettres, pas de chiffres lisibles, pas de logo, pas de signature, pas de filigrane."""
open("prompts/_ADN.txt", "w").write(ADN)

def w(i, txt):
    open(f"prompts/{i}.txt", "w").write(txt.strip() + "\n")

PAY = "Format PAYSAGE 16:9 (horizontal). "
w("titre", "Format PORTRAIT 9:16 (vertical). ILLUSTRATION CLÉ D'ÉCRAN TITRE. Un petit stade de ville à la tombée de la nuit, les projecteurs s'allument, tribunes en bois pleines de supporters en écharpes, brume sur la pelouse. Au premier plan, de dos, la silhouette d'un entraîneur en manteau long au bord de la ligne de touche, qui contemple le terrain. Le TIERS INFÉRIEUR de l'image est sombre et calme (pelouse dans l'ombre) pour y poser un logo et des boutons.")
w("bureau", PAY + "Le bureau de l'entraîneur sous les tribunes : bureau en bois couvert de papiers, tasse de café, vieux téléphone, tableau noir tactique avec aimants et flèches à la craie, fanions au mur, fenêtre sur la pelouse éclairée de nuit, lampe de bureau chaude. Aucun personnage. Le bas de l'image plus sombre pour y poser un titre.")
w("vestiaire", PAY + "Un vestiaire de football avant le match : bancs en bois, maillots suspendus aux crochets, crampons au sol, rouleaux de strap, rayon de lumière tombant d'une fenêtre haute, vapeur. Aucun personnage. Bas de l'image plus sombre.")
w("mercato", PAY + "Scène de signature de transfert vue de dessus : un contrat sur une table en bois, un stylo-plume, deux mains qui se serrent au-dessus de la table, un maillot plié, une liasse de billets, un téléphone à cadran, lueur de flash d'appareil photo. Aucun visage. Bas de l'image plus sombre.")
w("entrainement", PAY + "Le centre d'entraînement au petit matin dans la brume : plots et ballons sur l'herbe, petits buts, joueurs qui trottinent au loin, au premier plan un entraîneur de dos avec sifflet et planchette, rangée de peupliers, lever de soleil doré. Bas de l'image plus sombre.")
w("match", PAY + "Vue depuis le haut des tribunes d'un match en nocturne sous les projecteurs : la pelouse verte en perspective avec ses lignes blanches, joueurs minuscules, silhouettes de supporters au premier plan, pluie fine qui scintille dans les faisceaux. Spectaculaire et atmosphérique, composition sombre et sobre (l'image sert de fond flouté).")
w("trophee", PAY + "Une équipe célèbre un titre de champion sur la pelouse la nuit : joueurs stylisés qui soulèvent une grande coupe dorée, confettis, fumigènes rouges et dorés, supporters en liesse dans les tribunes, projecteurs. Bas de l'image plus sombre.")
w("conseil", PAY + "La salle du conseil d'administration du club : longue table en bois ciré, fauteuils en cuir, portraits d'anciens présidents aux murs, vitrine à trophées, fumée de cigare, fenêtre sur le toit du stade, trois dirigeants sévères en silhouette au bout de la table. Éclairage dramatique. Bas de l'image plus sombre.")
