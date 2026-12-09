import { mealAnalysisSchema } from '@bemeal/shared';
import analyses from './analysis.json';

export const assetPrefix = 'demo/fixtures';

export const profiles = [
  ['mira', 'Mira Patel', 'One good pan, too many jars of chili crisp.'],
  ['leo', 'Leo Chen', 'Meal prep optimist. Leftovers realist.'],
  ['nia', 'Nia Brooks', 'Crispy edges are the whole point.'],
  ['ollie', 'Ollie Hayes', 'Currently figuring out sourdough.'],
  ['sofia', 'Sofia Reyes', 'There’s always a lime in my bag.'],
  ['malik', 'Malik Johnson', 'Lunch breaks and late-night experiments.'],
  ['emma', 'Emma Walsh', 'Usually ordering the thing with mushrooms.'],
  ['sami', 'Sami Haddad', 'If there’s halloumi on the menu, I’m getting it.'],
  ['june', 'June Park', 'A running list of things that go with kimchi.'],
  ['mateo', 'Mateo Cruz', 'Spicy food, iced coffee, second helpings.'],
  ['arjun', 'Arjun Mehta', 'Cooking my way through a tiny apartment kitchen.'],
  ['ruby', 'Ruby Collins', 'Big believer in breakfast for dinner.'],
  ['imani', 'Imani Green', 'Plates from home, campus, and everywhere between.'],
  ['noah', 'Noah Miller', 'Eating whatever survived the walk home.'],
  ['leila', 'Leila Nasser', 'Market mornings and dinners with friends.'],
  ['alex', 'Alex Kim', 'Bowls over plates, most days.'],
].map(([slug, displayName, bio], index) => ({
  userId: `demo-${slug}`,
  handle: `demo_${slug}`,
  displayName,
  bio: `${bio} · Demo profile`,
  avatarKey: `${assetPrefix}/avatar-${index}.jpg`,
}));

// The meal photos were run through BeMeal's image-analysis worker. These are its stored results.
export const dishes = [
  ['breakfast', 'Flipped the first one straight onto the stove. The rest made it.'],
  ['breakfast', 'Made it out the door with five minutes to spare. Worth it.'],
  ['breakfast', 'Breakfast by the window before the library.'],
  ['lunch', 'Last night’s salmon got a much better second act.'],
  ['lunch', 'A very good lunch to eat between two very long classes.'],
  ['lunch', 'Packed this cold. Turns out the noodles are better that way.'],
  ['dinner', 'Roommate pizza night. We did not save leftovers.'],
  ['dinner', 'Crispy cauliflower and the cabbage that had been sitting in the fridge all week.'],
  ['dinner', 'One pan of mushrooms turned into dinner for three.'],
  ['breakfast', 'Crisped it seam-side down and somehow nothing fell out.'],
  ['lunch', 'Halloumi is my reward for remembering to pack lunch.'],
  ['dinner', 'Hot rice, cold kimchi, and a tiny kitchen that still smells incredible.'],
] as const;

export const plates = dishes.map(([slot, caption], index) => ({
  slot,
  caption,
  imageKey: `${assetPrefix}/meal-${index}.jpg`,
  analysis: mealAnalysisSchema.parse(analyses[index]),
}));
