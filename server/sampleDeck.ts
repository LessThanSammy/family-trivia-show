import type { Question } from '../shared/types.js';

export const SAMPLE_CHRISTMAS_DECK: Question[] = [
  {
    id: 'q1',
    round: 1,
    type: 'multiple_choice',
    question: 'Which department store originally created Rudolph the Red-Nosed Reindeer in 1939?',
    options: ['Macy’s', 'Montgomery Ward', 'Sears', 'Bloomingdale’s'],
    correctAnswer: 'Montgomery Ward',
    answerExplanation:
      'Copywriter Robert L. May wrote Rudolph as a coloring book giveaway for Montgomery Ward shoppers in 1939 — over 2.4 million copies were handed out that first Christmas!',
    timerSec: 25,
    hostNote: 'Ask if anyone remembers watching the 1964 stop-motion special!',
  },
  {
    id: 'q2',
    round: 2,
    type: 'picture_emoji',
    question: 'Name this classic holiday movie from the emoji clue!',
    media: '👦🏠😱🪜🎨🎄',
    options: ['Elf', 'Home Alone', 'The Polar Express', 'The Santa Clause'],
    correctAnswer: 'Home Alone',
    answerExplanation:
      'Released in 1990, Home Alone held the Guinness World Record as the highest-grossing live-action comedy of all time for over two decades.',
    timerSec: 20,
    questionBackground: 'linear-gradient(135deg, #1b3a4b 0%, #7f2929 100%)',
    hostNote: 'Bonus laugh: ask which booby trap would hurt the most!',
  },
  {
    id: 'q3',
    round: 3,
    type: 'true_false',
    question: 'True or False: "Jingle Bells" was originally written for Thanksgiving, not Christmas.',
    options: ['True', 'False'],
    correctAnswer: 'True',
    answerExplanation:
      'James Lord Pierpont published "The One Horse Open Sleigh" in 1857, and it was performed at a Thanksgiving service before becoming a Christmas classic. It was also the first song ever played in space (Gemini 6, 1965)!',
    timerSec: 20,
    hostNote: 'After this question, the TV automatically shows the Round 3 Scoreboard!',
  },
  {
    id: 'q4',
    round: 4,
    type: 'multiple_choice',
    question: 'In the movie "Elf," what are the four main food groups according to Buddy?',
    options: [
      'Candy, candy canes, candy corns, and syrup',
      'Cookies, cocoa, gingerbread, and frosting',
      'Sugar, spice, peppermint, and maple',
      'Fudge, marshmallows, icing, and sprinkles',
    ],
    correctAnswer: 'Candy, candy canes, candy corns, and syrup',
    answerExplanation:
      'Buddy happily pours maple syrup onto spaghetti — and Will Ferrell actually ate real spaghetti covered in candy and syrup during filming!',
    timerSec: 25,
    doublePoints: true,
    questionBackground: 'linear-gradient(135deg, #14532d 0%, #991b1b 100%)',
    hostNote: 'DOUBLE POINTS QUESTION! Build up the hype before revealing!',
  },
  {
    id: 'q5',
    round: 5,
    type: 'short_answer',
    question: 'What country started the tradition of putting up and decorating a Christmas tree?',
    correctAnswer: 'Germany',
    answerExplanation:
      'The modern Christmas tree tradition began in 16th-century Germany, where families decorated evergreen trees with apples, nuts, and candles before Prince Albert popularized it in Britain in the 1840s.',
    timerSec: 30,
    hostNote: 'Short answer! Tap Correct, Partial, or Wrong for each team on your Host screen.',
  },
  {
    id: 'q6',
    round: 6,
    type: 'multiple_choice',
    question: 'How many total gifts are given across all 12 verses of "The Twelve Days of Christmas"?',
    options: ['78', '144', '364', '365'],
    correctAnswer: '364',
    answerExplanation:
      'Because you receive the earlier gifts again on every new day (12 partridges, 22 turtle doves, 30 French hens...), the cumulative total is 364 — one gift for almost every day of the year!',
    timerSec: 30,
    finalWager: true,
    hostNote: 'FINAL WAGER QUESTION! Teams bet points before seeing the question, then you review final scores before publishing the Podium!',
  },
];
