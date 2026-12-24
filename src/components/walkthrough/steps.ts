// What the walkthrough says, step by step. Cream and dark steps alternate.
import type { ComponentType } from "react";

import { EndPicture, GlobePicture, PassportPicture, PostcardPicture, RankPicture, SlideshowPicture, TimelinePicture } from "./pictures";

export type Step = {
  // The small line above the headline.
  small: string;
  title: string;
  text: string;
  dark: boolean;
  // Null on the visitor's last step: it shows what one gets without and with an account.
  Picture: ComponentType | null;
};

const TOUR: Step[] = [
  {
    small: "Your timeline",
    title: "A trip down memory lane",
    text: "Every vacation gets its own page, year by year, with the photos and the people who were there.",
    dark: false,
    Picture: TimelinePicture,
  },
  {
    small: "Globe and map",
    title: "Every photo finds its place",
    text: "Photos that know where they were taken land on the map by themselves. The rest you place by hand.",
    dark: true,
    Picture: GlobePicture,
  },
  {
    small: "Postcards",
    title: "Turn the photo over",
    text: "The back has room for the story: when it was, where it was and what each of you remembers.",
    dark: false,
    Picture: PostcardPicture,
  },
  {
    small: "Your passport",
    title: "A stamp for every country",
    text: "Your vacations stamp your passport with the country and the date. Go back, and you get another one.",
    dark: true,
    Picture: PassportPicture,
  },
  {
    small: "Ranks",
    title: "Race the family up the ranks",
    text: "Vacations, photos and notes give XP. Climb from Daydreamer to Living Legend and see who is ahead.",
    dark: false,
    Picture: RankPicture,
  },
  {
    small: "Slideshow",
    title: "Dim the lights",
    text: "Send a slideshow to the TV and lean back: one photo at a time, or a whole vacation with its notes.",
    dark: true,
    Picture: SlideshowPicture,
  },
];

/** All steps. Someone signed in replays it, so the end offers no account. */
export function stepsFor(member: boolean): Step[] {
  return [
    ...TOUR,
    member
      ? {
          small: "Ready",
          title: "That is how it works",
          text: "You find this again under the question mark at the top of the page.",
          dark: false,
          Picture: EndPicture,
        }
      : {
          small: "Ready",
          title: "Shall we start?",
          text: "Take the demo tour first, or make it yours.",
          dark: false,
          Picture: null,
        },
  ];
}
