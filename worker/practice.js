import { sharesClueForm } from "./game.js";

const categories = {
  wildlife: "ANT BAT BEAR BEE BIRD CRANE DEER DUCK EAGLE FOX FROG HAWK HORSE LION MOUSE OTTER OWL RABBIT RAT SHARK SNAKE TIGER WOLF",
  terrain: "BANK BEACH CANYON CAVE CLIFF DESERT DUNE FIELD FOREST HILL ISLAND LAKE MEADOW MOUNTAIN PEAK RIVER ROCK SAND SUMMIT VALLEY",
  weather: "BREEZE CLOUD FOG FROST GALE HAIL ICE LIGHTNING RAIN SNOW STORM THUNDER WIND",
  kitchen: "APPLE BOWL BREAD CAKE CHEESE CUP DISH FORK KNIFE MILK OVEN PAN PEPPER PLATE POT SALT SPOON TISSUE",
  anatomy: "ANKLE ARM BRAIN CHEEK CHEST CHIN EAR ELBOW EYE FACE FOOT HAND HEAD KNEE LIP NAIL NECK NOSE RIB SKIN THUMB TONGUE TOOTH WRINKLE",
  theater: "ACTOR BALLET BENCH CAST CHOIR CURTAIN DANCE DRAMA MASK OPERA PLAY SCRIPT STAGE TICKET USHER",
  dwelling: "ATTIC BASEMENT BED BRICK CABIN CEILING CHAIR CHIMNEY DOOR FLOOR FLAT FRAME HALL HOUSE LADDER PORCH ROOF ROOM WALL WINDOW",
  garden: "ACORN BRANCH BUD FLOWER GRASS IVY LEAF MOSS PETAL ROOT SEED STEM THORN TREE VINE",
  travel: "ANCHOR BUS CAB CAR COACH ENGINE FERRY FLIGHT HARBOR JET MAP PORT RAIL ROAD SAIL SHIP TRACK TRAIN TRUCK WHEEL",
  games: "ACE BALL CARD CLUB COURT DICE GOAL JOKER KING NET PAWN PITCH QUEEN RACKET SCORE TEAM",
  fabric: "APRON BELT BLOUSE BUTTON CAP COAT DRESS GLOVE HAT HEM JACKET POCKET SCARF SHIRT SKIRT SOCK THREAD TIE",
  stationery: "BOOK CLIP ENVELOPE INK LETTER NOTE PAGE PAPER PEN PENCIL POST STAMP",
  color: "BLACK BLUE BROWN GOLD GRAY GREEN INDIGO ORANGE PINK PURPLE RED SCARLET SILVER TAN VIOLET WHITE YELLOW",
  workshop: "AXLE BOLT DRILL FILE HAMMER HANDLE HINGE HOOK NAIL PIPE SAW SCREW WIRE WRENCH",
  feelings: "ANGER DOUBT FEAR GRIEF GUILT HOPE JOY LOVE PRIDE SHAME",
  food: "APPLE BACON BEEF BERRY BEAN CHERRY CHICKEN CORN FIG GRAPE LEMON MELON NUT PEAR PIE RICE SNACK TOAST",
};
const associations = Object.entries(categories).map(([clue, words]) => [clue, new Set(words.split(" "))]);
function candidates(game, matches) {
  return game.words.flatMap((word, index) =>
    game.reveals[index] === undefined && matches(word) ? [index] : [],
  );
}

export function practiceClue(game) {
  const used = new Set(game.log.filter((entry) => entry.kind === "clue").map((entry) => entry.text.split(" ")[0].toLowerCase()));
  const legal = (clue) => !game.words.some((word, index) =>
    game.reveals[index] === undefined && sharesClueForm(clue, word),
  );
  const ranked = associations.flatMap(([word, words]) => {
    if (!legal(word) || used.has(word)) return [];
    const tiles = candidates(game, (tile) => words.has(tile));
    const count = tiles.filter((index) => game.key[index] === game.team).length;
    const penalty = tiles.reduce((risk, index) =>
      risk + (game.key[index] === "Assassin" ? 5 : game.key[index] === game.team ? 0 : 1), 0);
    return count > penalty ? [{ word, count, score: count - penalty }] : [];
  }).sort((a, b) => b.score - a.score);
  if (ranked.length) return { word: ranked[0].word, count: ranked[0].count };

  // Use broad meaning-based fallback clues for words outside the practice vocabulary.
  const fallback = ["everyday", "unusual", "concept", "familiar", "objects", "details", "common", "specific", ...associations.map(([word]) => word), "miscellaneous", "variety", "assorted"];
  const word = fallback.find((clue) => legal(clue) && !used.has(clue)) || fallback.find(legal);
  return { word, count: 1 };
}

export function practiceGuess(game) {
  const words = associations.find(([clue]) => clue === game.clue.word.toLowerCase())?.[1];
  const matching = words ? candidates(game, (word) => words.has(word)) : [];
  if (matching.length && game.guesses < game.clue.count) {
    return { tile: matching[game.token % matching.length] };
  }
  if (game.guesses) return { pass: true };
  const available = candidates(game, () => true);
  return { tile: available[game.token % available.length] };
}
