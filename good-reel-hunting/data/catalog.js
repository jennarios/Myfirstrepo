// SAMPLE movie catalog for the prototype.
// Which service carries which movie (and rental prices) is made-up demo data.
// In a later phase this file gets replaced by live lookups:
//   - TMDB "watch providers" for what's included with each subscription
//   - Watchmode (or similar) for rent / buy prices

const SERVICES = {
  netflix:   { name: 'Netflix',     url: (t) => `https://www.netflix.com/search?q=${encodeURIComponent(t)}` },
  prime:     { name: 'Prime Video', url: (t) => `https://www.amazon.com/s?k=${encodeURIComponent(t)}&i=instant-video` },
  disney:    { name: 'Disney+',     url: (t) => `https://www.disneyplus.com/search?q=${encodeURIComponent(t)}` },
  hulu:      { name: 'Hulu',        url: (t) => `https://www.hulu.com/search?q=${encodeURIComponent(t)}` },
  max:       { name: 'Max',         url: (t) => `https://play.max.com/search?q=${encodeURIComponent(t)}` },
  appletv:   { name: 'Apple TV',    url: (t) => `https://tv.apple.com/search?term=${encodeURIComponent(t)}` },
  peacock:   { name: 'Peacock',     url: (t) => `https://www.peacocktv.com/search?q=${encodeURIComponent(t)}` },
  paramount: { name: 'Paramount+',  url: (t) => `https://www.paramountplus.com/search/?q=${encodeURIComponent(t)}` },
};

// Rentals / purchases go through the Prime Video store or Apple TV store.
const rent = (price) => [
  { service: 'prime', type: 'rent', price },
  { service: 'appletv', type: 'rent', price },
];
const buy = (price) => [
  { service: 'prime', type: 'buy', price },
  { service: 'appletv', type: 'buy', price },
];

const m = (id, title, year, rating, genre, runtime, blurb, subs, paid = []) =>
  ({ id, title, year, rating, genre, runtime, blurb, subs, paid });

const MOVIES = [
  m('princess-bride', 'The Princess Bride', 1987, 'PG', 'Adventure', 98, 'A grandfather reads a tale of a farm boy, a princess, a giant, and a swordsman seeking revenge.', ['disney'], rent(3.99)),
  m('back-to-the-future', 'Back to the Future', 1985, 'PG', 'Sci-Fi', 116, 'A teenager is sent thirty years into the past in a time-traveling sports car.', ['peacock'], rent(3.99)),
  m('jurassic-park', 'Jurassic Park', 1993, 'PG-13', 'Adventure', 127, 'A theme park of cloned dinosaurs goes very, very wrong.', ['peacock'], rent(3.99)),
  m('toy-story', 'Toy Story', 1995, 'G', 'Animation', 81, 'A pull-string cowboy feels threatened when a space ranger becomes the favorite toy.', ['disney'], rent(2.99)),
  m('finding-nemo', 'Finding Nemo', 2003, 'G', 'Animation', 100, 'A nervous clownfish crosses the ocean to find his son.', ['disney'], rent(2.99)),
  m('the-incredibles', 'The Incredibles', 2004, 'PG', 'Animation', 115, 'A family of undercover superheroes is pulled back into action.', ['disney'], rent(2.99)),
  m('moana', 'Moana', 2016, 'PG', 'Animation', 107, 'A chief\'s daughter sails across the sea with a boastful demigod to save her island.', ['disney'], rent(3.99)),
  m('encanto', 'Encanto', 2021, 'PG', 'Animation', 102, 'The one member of a magical family without a gift may be its only hope.', ['disney'], rent(3.99)),
  m('shrek', 'Shrek', 2001, 'PG', 'Animation', 90, 'A grumpy ogre and a talkative donkey set off to rescue a princess.', ['peacock', 'netflix'], rent(3.99)),
  m('spider-verse', 'Spider-Man: Into the Spider-Verse', 2018, 'PG', 'Animation', 117, 'A Brooklyn teen discovers he is one of many spider-heroes across dimensions.', ['netflix'], rent(3.99)),
  m('mitchells', 'The Mitchells vs. the Machines', 2021, 'PG', 'Animation', 114, 'A family road trip is interrupted by a robot uprising.', ['netflix']),
  m('paddington-2', 'Paddington 2', 2017, 'PG', 'Comedy', 103, 'A polite bear is framed for stealing a pop-up book.', ['max'], rent(3.99)),
  m('the-goonies', 'The Goonies', 1985, 'PG', 'Adventure', 114, 'A group of kids follows a treasure map to save their homes.', ['max'], rent(3.99)),
  m('et', 'E.T. the Extra-Terrestrial', 1982, 'PG', 'Sci-Fi', 115, 'A lonely boy befriends a stranded visitor from another planet.', ['peacock'], rent(3.99)),
  m('home-alone', 'Home Alone', 1990, 'PG', 'Comedy', 103, 'A boy accidentally left behind at the holidays defends his house from burglars.', ['disney'], rent(3.99)),
  m('ratatouille', 'Ratatouille', 2007, 'G', 'Animation', 111, 'A rat with a gift for cooking teams up with a clumsy kitchen worker in Paris.', ['disney'], rent(2.99)),
  m('coco', 'Coco', 2017, 'PG', 'Animation', 105, 'A young musician journeys into the Land of the Dead to uncover his family history.', ['disney'], rent(3.99)),
  m('httyd', 'How to Train Your Dragon', 2010, 'PG', 'Animation', 98, 'A Viking teen befriends the dragon he was supposed to defeat.', ['peacock'], rent(3.99)),
  m('lego-movie', 'The Lego Movie', 2014, 'PG', 'Animation', 100, 'An ordinary construction worker is mistaken for the chosen one.', ['max'], rent(3.99)),
  m('matilda', 'Matilda', 1996, 'PG', 'Comedy', 98, 'A brilliant girl with telekinetic powers stands up to her awful principal.', ['netflix'], rent(2.99)),
  m('hook', 'Hook', 1991, 'PG', 'Adventure', 142, 'A grown-up Peter Pan returns to Neverland to rescue his children.', ['netflix'], rent(3.99)),
  m('the-sandlot', 'The Sandlot', 1993, 'PG', 'Comedy', 101, 'A new kid joins a neighborhood baseball team for one legendary summer.', ['disney', 'hulu'], rent(2.99)),
  m('night-museum', 'Night at the Museum', 2006, 'PG', 'Comedy', 108, 'A night guard discovers the exhibits come to life after dark.', ['disney'], rent(3.99)),
  m('school-of-rock', 'School of Rock', 2003, 'PG-13', 'Comedy', 109, 'A broke rocker poses as a substitute teacher and forms a band with his class.', ['paramount'], rent(3.99)),
  m('wonka', 'Wonka', 2023, 'PG', 'Musical', 116, 'A young chocolatier arrives in a city ruled by a chocolate cartel.', ['max'], [...rent(5.99), ...buy(19.99)]),
  m('wild-robot', 'The Wild Robot', 2024, 'PG', 'Animation', 102, 'A shipwrecked robot learns to survive on a wild island and raises an orphaned gosling.', ['peacock'], [...rent(5.99), ...buy(24.99)]),
  m('inside-out-2', 'Inside Out 2', 2024, 'PG', 'Animation', 96, 'New emotions move into a teenager\'s mind, and they want to run the show.', ['disney'], rent(5.99)),
  m('wicked', 'Wicked', 2024, 'PG', 'Musical', 160, 'Two very different students at a school of sorcery form an unlikely friendship.', [], [...rent(9.99), ...buy(24.99)]),
  m('dune-2', 'Dune: Part Two', 2024, 'PG-13', 'Sci-Fi', 166, 'A young duke unites with desert warriors to seek revenge.', ['max'], rent(5.99)),
  m('hidden-figures', 'Hidden Figures', 2016, 'PG', 'Drama', 127, 'Three brilliant mathematicians help launch America into space.', ['disney', 'hulu'], rent(3.99)),
  m('fantastic-mr-fox', 'Fantastic Mr. Fox', 2009, 'PG', 'Animation', 87, 'A clever fox\'s heists provoke three mean farmers.', ['disney', 'hulu'], rent(3.99)),
  m('sixth-sense', 'The Sixth Sense', 1999, 'PG-13', 'Thriller', 107, 'A child psychologist treats a boy who says he can see ghosts.', ['hulu'], rent(3.99)),
  m('ghostbusters', 'Ghostbusters', 1984, 'PG', 'Comedy', 105, 'Three out-of-work scientists open a ghost-catching business in New York.', ['netflix'], rent(3.99)),
  m('elf', 'Elf', 2003, 'PG', 'Comedy', 97, 'A human raised by elves at the North Pole goes looking for his father.', ['max'], rent(3.99)),
  m('muppet-movie', 'The Muppet Movie', 1979, 'G', 'Musical', 95, 'A frog leaves his swamp for Hollywood, making friends along the way.', ['disney']),
  m('mean-girls', 'Mean Girls', 2004, 'PG-13', 'Comedy', 97, 'A homeschooled teen navigates the social food chain of high school.', ['paramount'], rent(3.99)),
  m('twisters', 'Twisters', 2024, 'PG-13', 'Action', 122, 'Storm chasers race to test a risky plan to tame tornadoes.', [], [...rent(5.99), ...buy(19.99)]),
  m('kung-fu-panda-4', 'Kung Fu Panda 4', 2024, 'PG', 'Animation', 94, 'A panda warrior must train a successor while facing a shape-shifting sorceress.', ['peacock'], rent(5.99)),
  m('minecraft-movie', 'A Minecraft Movie', 2025, 'PG', 'Adventure', 101, 'Four misfits are pulled into a blocky world where imagination is everything.', [], [...rent(9.99), ...buy(24.99)]),
  m('wall-e', 'WALL-E', 2008, 'G', 'Animation', 98, 'A lonely trash-compacting robot falls in love and follows her into space.', ['disney'], rent(2.99)),
];

module.exports = { MOVIES, SERVICES };
