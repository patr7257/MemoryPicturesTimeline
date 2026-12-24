// The example family: the Holms, who do not exist, and everything "their"
// account holds. Typed by hand. Coordinates are those of the real places.
// Photo times are the camera's wall clock stored as UTC, as in the real app.
// No database, no server-only module: this is bundled for the browser.
import type { CountryStatus } from "@/lib/countries";

import photoFiles from "./photos.json";

export type DemoPerson = { id: string; name: string; color: string };

export type DemoTrip = {
  id: string;
  title: string;
  description: string;
  // yyyy-mm-dd
  startDate: string;
  endDate: string;
  locationName: string;
  countryKey: string;
  lat: number;
  lng: number;
  personIds: string[];
  // Null until its picture is built: the first photo is the cover then.
  coverPhotoId: string | null;
  createdBy: string | null;
};

// One entry of photos.json, written by scripts/build-demo-photos.mjs.
export type DemoPhotoFile = {
  width: number;
  height: number;
  blurhash: string;
  title: string;
  author: string;
  sourceUrl: string;
  licence: string;
  licenceUrl: string;
};

export type DemoPhotoEntry = {
  id: string;
  tripId: string;
  takenAt: Date;
  lat: number;
  lng: number;
  city: string;
  country: string;
  caption: string | null;
  uploaderId: string;
};

export type DemoPhoto = DemoPhotoEntry & Pick<DemoPhotoFile, "width" | "height" | "blurhash">;

export type DemoNote = {
  id: string;
  tripId: string;
  // Null for a note on the vacation itself.
  photoId: string | null;
  authorId: string;
  body: string;
  createdAt: Date;
};

export type DemoCountryMark = { personId: string; countryKey: string; status: CountryStatus; year: number | null };

// The family's id and name.
export const DEMO_FAMILY = { id: "demo-family-holm", name: "The Holm family" };

// The five, with a key of the palette in person-colors.ts each.
export const DEMO_PEOPLE: readonly DemoPerson[] = [
  { id: "demo-maja", name: "Maja", color: "rose" },
  { id: "demo-jonas", name: "Jonas", color: "blue" },
  { id: "demo-freja", name: "Freja", color: "ochre" },
  { id: "demo-emil", name: "Emil", color: "mint" },
  { id: "demo-inger", name: "Inger", color: "plum" },
];

const PEOPLE_BY_INITIAL: Record<string, string> = {
  M: "demo-maja",
  J: "demo-jonas",
  F: "demo-freja",
  E: "demo-emil",
  I: "demo-inger",
};

// who: initials of the people on the vacation (M, J, F, E, I).
function v(
  slug: string,
  title: string,
  startDate: string,
  endDate: string,
  locationName: string,
  countryKey: string,
  lat: number,
  lng: number,
  who: string,
  description: string,
  // The family picture on the cover.
  coverRef = "f1",
): DemoTrip {
  const id = `demo-trip-${slug}`;
  const cover = `demo-photo-${slug}-${coverRef}`;
  return {
    id,
    title,
    description,
    startDate,
    endDate,
    locationName,
    countryKey,
    lat,
    lng,
    personIds: [...who].map((initial) => PEOPLE_BY_INITIAL[initial]),
    coverPhotoId: cover in photoFiles ? cover : null,
    createdBy: null,
  };
}

// The 24 vacations, oldest first.
export const DEMO_TRIPS: readonly DemoTrip[] = [
  v("rome-2008", "Rome, our first trip", "2008-05-09", "2008-05-14", "Rome, Italy", "380", 41.8902, 12.4922, "MJ",
    "Five days, one guidebook and far too much walking. We decided on the last evening that we would do this again."),
  v("skagen-2009", "Skagen, the yellow houses", "2009-07-18", "2009-07-22", "Skagen, Denmark", "208", 57.7209, 10.5839, "MJ",
    "A borrowed tent, one rainy day and three perfect ones."),
  v("lofoten-2010", "North to Lofoten", "2010-06-19", "2010-06-27", "Lofoten, Norway", "578", 67.9324, 13.0894, "MJ",
    "Midnight sun, red cabins and the smell of drying cod everywhere."),
  v("barcelona-2011", "Barcelona before the baby", "2011-03-12", "2011-03-16", "Barcelona, Spain", "724", 41.3874, 2.1686, "MJ",
    "The last trip for two. We slept late on purpose."),
  v("skagen-2012", "First summer with Freja", "2012-07-07", "2012-07-14", "Skagen, Denmark", "208", 57.7209, 10.5839, "MJFI",
    "Farmor Inger came along and took every early morning. We slept."),
  v("paris-2013", "Paris with a stroller", "2013-09-05", "2013-09-09", "Paris, France", "250", 48.8566, 2.3522, "MJF",
    "We saw three parks, one museum and every pigeon."),
  v("crete-2014", "Warm water in Crete", "2014-06-14", "2014-06-28", "Elafonisi, Greece", "300", 35.2718, 23.5415, "MJF",
    "Two weeks of shallow turquoise water, exactly right for a three year old."),
  v("scotland-2015", "Emil sees Scotland", "2015-08-01", "2015-08-10", "Isle of Skye, United Kingdom", "826", 57.6433, -6.2654, "MJFE",
    "Four days of rain, two of sun. The baby did not care either way."),
  v("skagen-2016", "Skagen with everyone", "2016-07-16", "2016-07-23", "Skagen, Denmark", "208", 57.7209, 10.5839, "MJFEI",
    "All five of us, one house, seven days without looking at a clock."),
  v("marrakech-2017", "Colours of Marrakech", "2017-10-14", "2017-10-19", "Marrakech, Morocco", "504", 31.6295, -7.9811, "MJFE",
    "Autumn break somewhere that smells of mint and cumin."),
  v("tyrol-2018", "Up in the Tyrol", "2018-07-07", "2018-07-14", "Achensee, Austria", "040", 47.44, 11.71, "MJFE",
    "The first real hiking holiday. Snacks every four hundred metres."),
  v("japan-2019", "Three weeks in Japan", "2019-04-06", "2019-04-26", "Kyoto, Japan", "392", 34.9671, 135.7727, "MJFE",
    "The big one. Saved for three years and would do it again tomorrow."),
  v("vienna-2019", "A weekend for cake", "2019-11-15", "2019-11-17", "Vienna, Austria", "040", 48.2082, 16.3738, "MJ",
    "Two nights without children. We mostly ate cake and slept."),
  v("bornholm-2020", "The summer we stayed home", "2020-07-11", "2020-07-25", "Gudhjem, Denmark", "208", 55.2119, 14.9703, "MJFEI",
    "No flights this year. Bikes, smoked herring and the whole family on one island."),
  v("sweden-2021", "A cabin in Småland", "2021-06-26", "2021-07-03", "Småland, Sweden", "752", 56.8777, 14.8091, "MJFE",
    "No internet and a rowing boat. Nobody complained after day two."),
  v("bornholm-2021", "Farmor and the children", "2021-10-16", "2021-10-22", "Allinge, Denmark", "208", 55.277, 14.801, "IFE",
    "Autumn holiday with Inger, parents not invited. We are told there was pancake every day."),
  v("lisbon-2022", "Ten years married", "2022-05-19", "2022-05-23", "Lisbon, Portugal", "620", 38.7223, -9.1393, "MJ",
    "Ten years. We took the tram up every hill and walked down."),
  v("iceland-2022", "Around Iceland", "2022-07-09", "2022-07-19", "Vík, Iceland", "352", 63.4187, -19.0064, "MJFE",
    "One small camper van, four people and more waterfalls than we could name."),
  v("usa-2023", "Canyons and a big city", "2023-07-22", "2023-08-05", "Grand Canyon, United States", "840", 36.0544, -112.1401, "MJFE",
    "Two weeks, one rental car and a playlist we can never hear again."),
  v("amsterdam-2023", "Freja picks the city", "2023-10-14", "2023-10-17", "Amsterdam, Netherlands", "528", 52.3676, 4.9041, "MF",
    "Freja turned twelve and chose Amsterdam. Just the two of us."),
  v("dolomites-2024", "Italy again, higher up", "2024-07-06", "2024-07-14", "Seceda, Italy", "380", 46.599, 11.724, "MJFE",
    "Back in Italy, sixteen years later. No guidebook, one teenager and one in training."),
  v("skagen-2024", "Skagen, of course", "2024-08-03", "2024-08-09", "Skagen, Denmark", "208", 57.7209, 10.5839, "MJFEI",
    "Inger turns seventy next year and says she is not done with cold water."),
  v("croatia-2025", "Jumping in Croatia", "2025-07-12", "2025-07-22", "Rovinj, Croatia", "191", 45.0812, 13.6387, "MJFE",
    "The summer of jumping off rocks. Every single day.", "f2"),
  v("skagen-2026", "One more week at Skagen", "2026-07-18", "2026-07-25", "Skagen, Denmark", "208", 57.7209, 10.5839, "MJFEI",
    "Freja is taller than Farmor now. The house is the same.", "f2"),
];

const COUNTRY_NAMES: Record<string, string> = {
  "380": "Italy",
  "208": "Denmark",
  "578": "Norway",
  "724": "Spain",
  "250": "France",
  "300": "Greece",
  "826": "United Kingdom",
  "504": "Morocco",
  "040": "Austria",
  "392": "Japan",
  "752": "Sweden",
  "620": "Portugal",
  "352": "Iceland",
  "840": "United States",
  "528": "Netherlands",
  "191": "Croatia",
};

const countryOfTrip = new Map(DEMO_TRIPS.map((t) => [t.id, COUNTRY_NAMES[t.countryKey]]));

// ref: "s1" for a picture of a place, "f1" for one of the family (AI made).
// time: "yyyy-mm-ddThh:mm", the camera's clock.
function p(
  slug: string,
  ref: string,
  time: string,
  lat: number,
  lng: number,
  city: string,
  by: string,
  caption: string | null,
): DemoPhotoEntry {
  const tripId = `demo-trip-${slug}`;
  return {
    id: `demo-photo-${slug}-${ref}`,
    tripId,
    takenAt: new Date(`${time}:00Z`),
    lat,
    lng,
    city,
    country: countryOfTrip.get(tripId) ?? "",
    caption,
    uploaderId: `demo-${by}`,
  };
}

// Every photo the example is meant to hold, whether its picture is built or not.
export const DEMO_PHOTO_ENTRIES: readonly DemoPhotoEntry[] = [
  p("rome-2008", "s1", "2008-05-10T10:15", 41.8925, 12.4853, "Rome", "maja", "The Forum before the heat arrived."),
  p("rome-2008", "s2", "2008-05-10T16:40", 41.9009, 12.4833, "Rome", "maja", "We both threw a coin. No secrets about what we wished for."),
  p("rome-2008", "s3", "2008-05-11T13:05", 41.8986, 12.4769, "Rome", "maja", "Third gelato of the day."),
  p("rome-2008", "s4", "2008-05-11T19:30", 41.8895, 12.4695, "Rome", "maja", null),
  p("rome-2008", "s5", "2008-05-12T12:00", 41.9022, 12.4539, "Rome", "maja", "Worth all the stairs."),
  p("rome-2008", "f1", "2008-05-09T18:45", 41.8897, 12.492, "Rome", "maja", "First evening."),
  p("rome-2008", "f2", "2008-05-11T20:10", 41.8893, 12.4698, "Rome", "jonas", null),
  p("rome-2008", "f3", "2008-05-13T09:20", 41.8956, 12.4722, "Rome", "maja", "Jonas and his map. We still got lost."),
  p("skagen-2009", "s1", "2009-07-19T11:00", 57.7446, 10.6486, "Skagen", "maja", "Kattegat on one side, Skagerrak on the other."),
  p("skagen-2009", "f1", "2009-07-19T11:20", 57.744, 10.647, "Skagen", "maja", "Shoes off the whole day."),
  p("skagen-2009", "f2", "2009-07-20T20:40", 57.736, 10.631, "Skagen", "maja", null),
  p("lofoten-2010", "s1", "2010-06-20T14:00", 67.9324, 13.0894, "Reine", "maja", "Reine, with mountains straight out of the sea."),
  p("lofoten-2010", "s2", "2010-06-22T14:10", 67.9324, 13.0894, "Reine", "maja", "You get used to the smell. Jonas says."),
  p("lofoten-2010", "f1", "2010-06-23T13:00", 67.9405, 13.105, "Reine", "jonas", "My legs complained for two days."),
  p("barcelona-2011", "s1", "2011-03-13T10:30", 41.3817, 2.1716, "Barcelona", "maja", "We bought far too much dried fruit."),
  p("barcelona-2011", "s2", "2011-03-14T15:00", 41.4036, 2.1744, "Barcelona", "maja", "Still not finished. Neither is our list of names."),
  p("barcelona-2011", "f1", "2011-03-15T17:45", 41.3784, 2.1925, "Barcelona", "maja", "Freja was there too, sort of."),
  p("skagen-2012", "s1", "2012-07-09T10:00", 57.7232, 10.59, "Skagen", "maja", "Our rented house, the yellow one."),
  p("skagen-2012", "s2", "2012-07-11T15:00", 57.738, 10.634, "Skagen", "maja", null),
  p("skagen-2012", "f1", "2012-07-08T09:30", 57.724, 10.596, "Skagen", "maja", "I have not forgotten how to do this."),
  p("skagen-2012", "f2", "2012-07-10T16:20", 57.726, 10.6, "Skagen", "maja", "First meeting with sand."),
  p("paris-2013", "s1", "2013-09-06T11:00", 48.8462, 2.3372, "Paris", "maja", "The Luxembourg gardens, two hours and one nap."),
  p("paris-2013", "s2", "2013-09-07T16:00", 48.867, 2.334, "Paris", "maja", null),
  p("paris-2013", "f1", "2013-09-07T10:10", 48.8468, 2.338, "Paris", "maja", "Pigeon patrol."),
  p("paris-2013", "f2", "2013-09-08T17:30", 48.853, 2.3499, "Paris", "jonas", null),
  p("crete-2014", "s1", "2014-06-18T12:00", 35.2718, 23.5415, "Elafonisi", "maja", "The water really is that colour."),
  p("crete-2014", "s2", "2014-06-20T18:00", 35.271, 23.541, "Elafonisi", "maja", "Our corner at the taverna."),
  p("crete-2014", "f1", "2014-06-19T11:00", 35.27, 23.54, "Elafonisi", "maja", "She did not come out for three hours."),
  p("crete-2014", "f2", "2014-06-22T20:30", 35.5175, 24.017, "Chania", "maja", null),
  p("scotland-2015", "s1", "2015-08-04T14:00", 57.6433, -6.2654, "Skye", "maja", "The Quiraing, in the one dry hour."),
  p("scotland-2015", "s2", "2015-08-08T11:00", 55.9486, -3.1932, "Edinburgh", "maja", null),
  p("scotland-2015", "f1", "2015-08-04T14:30", 57.644, -6.266, "Skye", "maja", "Highest nap of his life so far."),
  p("scotland-2015", "f2", "2015-08-06T16:00", 57.4124, -6.196, "Portree", "jonas", null),
  p("skagen-2016", "s1", "2016-07-17T09:00", 57.721, 10.584, "Skagen", "maja", "The church that the sand took."),
  p("skagen-2016", "s2", "2016-07-18T14:00", 57.65, 10.406, "Skagen", "maja", "The big dune. It moves, and so did we."),
  p("skagen-2016", "s3", "2016-07-19T16:00", 57.7446, 10.6486, "Skagen", "maja", null),
  p("skagen-2016", "f1", "2016-07-17T11:00", 57.7446, 10.648, "Skagen", "maja", "All of us at the tip of Denmark."),
  p("skagen-2016", "f2", "2016-07-18T14:30", 57.6505, 10.407, "Skagen", "maja", "Sand in every single pocket."),
  p("skagen-2016", "f3", "2016-07-19T16:00", 57.73, 10.62, "Skagen", "maja", null),
  p("skagen-2016", "f4", "2016-07-21T18:00", 57.7235, 10.593, "Skagen", "maja", "Nobody peels faster."),
  p("marrakech-2017", "s1", "2017-10-15T11:00", 31.631, -7.987, "Marrakech", "maja", "Freja wanted one of each colour."),
  p("marrakech-2017", "s2", "2017-10-16T19:00", 31.6258, -7.9891, "Marrakech", "maja", null),
  p("marrakech-2017", "f1", "2017-10-15T11:30", 31.63, -7.986, "Marrakech", "jonas", null),
  p("marrakech-2017", "f2", "2017-10-17T10:00", 31.628, -7.985, "Marrakech", "maja", "He practised. The table got most of it."),
  p("tyrol-2018", "s1", "2018-07-08T13:00", 47.44, 11.71, "Achensee", "maja", "Cold, clear and green."),
  p("tyrol-2018", "s2", "2018-07-10T12:00", 47.3297, 11.1873, "Seefeld", "maja", null),
  p("tyrol-2018", "f1", "2018-07-09T11:00", 47.45, 11.7, "Pertisau", "maja", "Emil walked it all. Almost."),
  p("tyrol-2018", "f2", "2018-07-11T15:00", 47.435, 11.715, "Achensee", "maja", "Eleven degrees. Eleven jumps."),
  p("japan-2019", "s1", "2019-04-08T14:00", 35.6595, 139.7005, "Tokyo", "maja", "Emil counted people until he gave up."),
  p("japan-2019", "s2", "2019-04-11T10:00", 34.9671, 135.7727, "Kyoto", "maja", "Ten thousand gates, we were told."),
  p("japan-2019", "s3", "2019-04-16T15:00", 34.687, 135.835, "Nara", "maja", null),
  p("japan-2019", "s4", "2019-04-16T11:00", 34.6851, 135.843, "Nara", "maja", "One of them ate our map."),
  p("japan-2019", "s5", "2019-04-19T19:00", 34.486, 133.362, "Fukuyama", "maja", "Best meal of the trip cost almost nothing."),
  p("japan-2019", "f1", "2019-04-10T09:00", 35.017, 135.671, "Arashiyama", "jonas", null),
  p("japan-2019", "f2", "2019-04-11T10:30", 34.9675, 135.773, "Kyoto", "maja", "Somewhere around gate 600."),
  p("japan-2019", "f3", "2019-04-16T11:20", 34.6855, 135.8435, "Nara", "maja", "The deer was hungry. He could not stop laughing."),
  p("japan-2019", "f4", "2019-04-21T18:00", 35.5171, 138.7518, "Fujikawaguchiko", "maja", "We waited two hours for that mountain."),
  p("vienna-2019", "s1", "2019-11-16T11:00", 48.2167, 16.3958, "Vienna", "maja", null),
  p("vienna-2019", "s2", "2019-11-16T15:00", 48.204, 16.369, "Vienna", "maja", "Research."),
  p("vienna-2019", "f1", "2019-11-16T17:00", 48.1858, 16.3128, "Vienna", "maja", null),
  p("bornholm-2020", "s1", "2020-07-12T10:00", 55.203, 14.981, "Gudhjem", "maja", "The thatched house in Melsted we all wanted to buy."),
  p("bornholm-2020", "s2", "2020-07-14T13:00", 55.271, 14.755, "Allinge", "maja", "Emil defended it alone."),
  p("bornholm-2020", "s3", "2020-07-16T12:00", 55.135, 15.142, "Svaneke", "maja", null),
  p("bornholm-2020", "s4", "2020-07-18T14:00", 54.994, 15.07, "Dueodde", "maja", "Sand so fine it squeaks."),
  p("bornholm-2020", "f1", "2020-07-13T18:00", 55.21, 14.97, "Gudhjem", "maja", "Twelve kilometres and only one mutiny."),
  p("bornholm-2020", "f2", "2020-07-18T14:30", 54.9945, 15.071, "Dueodde", "maja", null),
  p("bornholm-2020", "f3", "2020-07-19T19:00", 55.136, 15.143, "Svaneke", "maja", "Sun over Gudhjem, as it must be."),
  p("bornholm-2020", "f4", "2020-07-23T21:00", 55.2115, 14.969, "Gudhjem", "jonas", null),
  p("sweden-2021", "s1", "2021-06-27T08:00", 57.165, 14.79, "Växjö", "maja", "The view from the porch."),
  p("sweden-2021", "s2", "2021-06-30T14:00", 56.658, 16.355, "Kalmar", "maja", null),
  p("sweden-2021", "f1", "2021-06-28T16:00", 56.901, 14.801, "Växjö", "maja", "Captain Emil."),
  p("sweden-2021", "f2", "2021-07-01T20:30", 56.9005, 14.8005, "Växjö", "jonas", null),
  p("bornholm-2021", "s1", "2021-10-18T11:00", 55.132, 15.151, "Svaneke", "inger", "The wind nearly took my hat."),
  p("bornholm-2021", "f1", "2021-10-17T15:00", 55.277, 14.8, "Allinge", "inger", "They found forty two stones. All came home."),
  p("bornholm-2021", "f2", "2021-10-19T17:00", 55.2775, 14.8015, "Allinge", "freja", "Do not tell your father how much syrup."),
  p("lisbon-2022", "s1", "2022-05-20T10:00", 38.712, -9.13, "Lisbon", "maja", "Number 28, standing room only."),
  p("lisbon-2022", "s2", "2022-05-21T11:00", 40.2096, -8.4323, "Coimbra", "maja", "Waiting for the train in Coimbra."),
  p("lisbon-2022", "f1", "2022-05-21T19:30", 38.7157, -9.133, "Lisbon", "maja", "The wind took the cap."),
  p("iceland-2022", "s1", "2022-07-10T15:00", 63.5321, -19.5114, "Skógar", "maja", "You hear it in your stomach."),
  p("iceland-2022", "s2", "2022-07-12T12:00", 64.0784, -16.2306, "Jökulsárlón", "maja", "Ice older than Farmor. She was not amused."),
  p("iceland-2022", "s3", "2022-07-13T18:00", 63.4044, -19.07, "Vík", "maja", null),
  p("iceland-2022", "s4", "2022-07-15T10:00", 64.3104, -20.3024, "Geysir", "maja", "We stood through five of them."),
  p("iceland-2022", "s5", "2022-07-16T14:00", 63.93, -21, "Selfoss", "maja", null),
  p("iceland-2022", "f1", "2022-07-10T15:30", 63.5325, -19.512, "Skógar", "maja", "Soaked. Happy."),
  p("iceland-2022", "f2", "2022-07-12T12:40", 64.079, -16.231, "Jökulsárlón", "maja", "Tasting a real glacier."),
  p("iceland-2022", "f3", "2022-07-14T16:00", 63.9, -21.1, "Hveragerði", "maja", "Warm stream, cold air, no towels."),
  p("usa-2023", "s1", "2023-07-24T18:30", 36.0617, -112.1077, "Grand Canyon", "maja", "No photo does it."),
  p("usa-2023", "s2", "2023-07-27T09:00", 36.998, -110.0985, "Monument Valley", "maja", "Emil asked where the cowboys were."),
  p("usa-2023", "s3", "2023-08-03T17:00", 40.7061, -73.9969, "New York", "maja", "Last day, sore feet, big city."),
  p("usa-2023", "f1", "2023-07-24T18:45", 36.062, -112.108, "Grand Canyon", "maja", "Nobody managed to stay quiet."),
  p("usa-2023", "f2", "2023-07-28T13:00", 36.86, -111.37, "Page", "maja", null),
  p("usa-2023", "f3", "2023-07-30T08:00", 36.5, -117, "Death Valley", "maja", null),
  p("amsterdam-2023", "s1", "2023-10-15T10:00", 52.374, 4.884, "Amsterdam", "maja", "Bikes have right of way. We learned."),
  p("amsterdam-2023", "s2", "2023-10-16T12:00", 52.474, 4.816, "Zaandam", "maja", null),
  p("amsterdam-2023", "f1", "2023-10-15T15:00", 52.37, 4.889, "Amsterdam", "maja", "Best travel company."),
  p("dolomites-2024", "s1", "2024-07-08T11:00", 46.599, 11.724, "Ortisei", "maja", "That ridge is real."),
  p("dolomites-2024", "s2", "2024-07-10T10:00", 46.6943, 12.0854, "Braies", "maja", "Rowed for an hour, mostly in circles."),
  p("dolomites-2024", "s3", "2024-07-12T13:00", 46.6187, 12.3027, "Cortina", "maja", null),
  p("dolomites-2024", "f1", "2024-07-08T11:30", 46.5995, 11.7245, "Ortisei", "maja", "Emil led. We followed. Mistake."),
  p("dolomites-2024", "f2", "2024-07-10T10:30", 46.6945, 12.086, "Braies", "jonas", null),
  p("skagen-2024", "s1", "2024-08-04T10:00", 57.723, 10.59, "Skagen", "maja", null),
  p("skagen-2024", "f1", "2024-08-05T08:00", 57.73, 10.62, "Skagen", "maja", "Seventeen degrees. Lovely."),
  p("skagen-2024", "f2", "2024-08-06T13:00", 57.7446, 10.648, "Skagen", "maja", "Five pairs. All accounted for."),
  p("skagen-2024", "f3", "2024-08-07T20:00", 57.724, 10.594, "Skagen", "maja", null),
  p("croatia-2025", "s1", "2025-07-13T16:00", 45.0812, 13.6387, "Rovinj", "maja", "Rovinj from the water."),
  p("croatia-2025", "s2", "2025-07-18T11:00", 44.898, 15.611, "Plitvice", "maja", null),
  p("croatia-2025", "f1", "2025-07-14T14:00", 45.075, 13.635, "Rovinj", "maja", "Look. Look! Did you get it?"),
  p("croatia-2025", "f2", "2025-07-19T20:00", 45.0815, 13.639, "Rovinj", "maja", null),
  p("skagen-2026", "s1", "2026-07-19T21:30", 57.738, 10.633, "Skagen", "maja", "The long way out to the tip."),
  p("skagen-2026", "f1", "2026-07-20T11:00", 57.7446, 10.648, "Skagen", "maja", "When did that happen?"),
  p("skagen-2026", "f2", "2026-07-24T19:00", 57.7236, 10.5932, "Skagen", "maja", "Same time next year."),
];

const files: Record<string, DemoPhotoFile> = photoFiles;

// The photos that have a picture: the only ones the example shows.
export const DEMO_PHOTOS: readonly DemoPhoto[] = DEMO_PHOTO_ENTRIES.flatMap((entry) => {
  const file = files[entry.id];
  return file ? [{ ...entry, width: file.width, height: file.height, blurhash: file.blurhash }] : [];
});

const shown = new Set(DEMO_PHOTOS.map((photo) => photo.id));

// ref: the photo the note is on, or null for the vacation itself.
function n(slug: string, ref: string | null, author: string, date: string, body: string, index: number): DemoNote {
  return {
    id: `demo-note-${index}`,
    tripId: `demo-trip-${slug}`,
    photoId: ref === null ? null : `demo-photo-${slug}-${ref}`,
    authorId: `demo-${author}`,
    body,
    createdAt: new Date(`${date}T18:00:00Z`),
  };
}

// Notes in their own voices. A note on a photo without a picture yet is left out.
export const DEMO_NOTES: readonly DemoNote[] = [
  n("rome-2008", null, "maja", "2008-05-20", "I kept the metro tickets. All eleven of them.", 1),
  n("rome-2008", "s2", "jonas", "2008-05-21", "For the record, my coin went further.", 2),
  n("rome-2008", "s4", "maja", "2008-05-22", "The little place behind this square. We have to find it again.", 3),
  n("skagen-2009", "f1", "jonas", "2009-07-30", "The water was freezing. Maja says refreshing.", 4),
  n("skagen-2009", null, "maja", "2009-08-02", "Next year we bring a tent that holds water out.", 5),
  n("lofoten-2010", "s1", "maja", "2010-07-01", "I still cannot believe we slept right under those mountains.", 6),
  n("lofoten-2010", "f1", "jonas", "2010-07-03", "I took this one and then sat very far from the edge.", 7),
  n("barcelona-2011", null, "maja", "2011-03-20", "Name shortlist written on a napkin. Freja won.", 8),
  n("barcelona-2011", "f1", "jonas", "2011-03-21", "Last quiet beach for about eighteen years.", 9),
  n("skagen-2012", "f1", "inger", "2012-07-20", "She laughed the whole way down to the water.", 10),
  n("skagen-2012", "f2", "jonas", "2012-07-21", "We are still finding sand in the pram.", 11),
  n("paris-2013", "f1", "maja", "2013-09-12", "Forty minutes of pigeons. Zero minutes of the Louvre.", 12),
  n("crete-2014", "f1", "inger", "2014-07-02", "A real little fish. Just like her mother.", 13),
  n("crete-2014", "s2", "jonas", "2014-07-03", "The owner gave us watermelon every single night.", 14),
  n("scotland-2015", "f2", "maja", "2015-08-15", "The boots were new. They did not stay new.", 15),
  n("scotland-2015", null, "jonas", "2015-08-16", "Emil has now seen Scotland. He remembers nothing and was delighted throughout.", 16),
  n("skagen-2016", "f1", "inger", "2016-07-30", "I shall have this one framed.", 17),
  n("skagen-2016", "f4", "maja", "2016-07-31", "Inger peeled, the rest of us ate. A fair system.", 18),
  n("skagen-2016", "s2", "jonas", "2016-08-01", "Climbing up took an hour. Coming down took Freja nine seconds.", 19),
  n("marrakech-2017", "s1", "freja", "2017-10-22", "I liked the red one and the yellow one best.", 20),
  n("marrakech-2017", "f2", "maja", "2017-10-23", "Jonas has never been so proud of a glass of tea.", 21),
  n("tyrol-2018", "f2", "freja", "2018-07-20", "Mine was the best jump.", 22),
  n("japan-2019", "f3", "freja", "2019-05-01", "The deer liked Emil more because he is small like them.", 23),
  n("japan-2019", "f4", "maja", "2019-05-02", "Two hours on a cold beach. Worth every minute.", 24),
  n("japan-2019", "s5", "jonas", "2019-05-03", "I have tried to make this at home four times. Do not ask.", 25),
  n("japan-2019", "f2", "inger", "2019-05-05", "Such a long way from home. Thank you for the postcard.", 26),
  n("vienna-2019", "s2", "maja", "2019-11-20", "Cake before lunch and nobody to tell us off.", 27),
  n("bornholm-2020", "f1", "freja", "2020-07-28", "I was not the one who did the mutiny.", 28),
  n("bornholm-2020", "f4", "inger", "2020-07-29", "We talked until it was too cold, and then a little longer.", 29),
  n("bornholm-2020", "s2", "jonas", "2020-07-30", "Castle held. No casualties, one ice cream lost.", 30),
  n("sweden-2021", "f1", "maja", "2021-07-05", "They came back three hours later with no fish and very happy.", 31),
  n("bornholm-2021", "f2", "freja", "2021-10-24", "Farmor lets us put the syrup on ourselves.", 32),
  n("bornholm-2021", "f1", "maja", "2021-10-24", "We missed them terribly. We also slept until nine.", 33),
  n("lisbon-2022", "f1", "jonas", "2022-05-28", "Ten years, and she still walks faster uphill than me.", 34),
  n("iceland-2022", "f1", "emil", "2022-07-25", "The waterfall was so loud I had to shout.", 35),
  n("iceland-2022", "f3", "freja", "2022-07-26", "Putting socks back on was the worst part.", 36),
  n("usa-2023", "f1", "freja", "2023-08-10", "Dad made us do the arms twice for the photo.", 37),
  n("usa-2023", "f2", "emil", "2023-08-10", "Vanilla.", 38),
  n("amsterdam-2023", "f1", "freja", "2023-10-20", "Can we do one every year?", 39),
  n("dolomites-2024", "f1", "maja", "2024-07-18", "Remember Rome? We thought that was a lot of walking.", 40),
  n("skagen-2024", "f1", "jonas", "2024-08-12", "My mother, braver than the rest of us combined.", 41),
  n("croatia-2025", "f1", "emil", "2025-07-26", "It was at least ten metres. Maybe fifteen.", 42),
  n("skagen-2026", "f1", "inger", "2026-07-30", "I remember carrying you down this beach.", 43),
  n("skagen-2026", null, "freja", "2026-07-31", "Booked for next year already. I am in charge of the music.", 44),
].filter((note) => note.photoId === null || shown.has(note.photoId));

// Countries written down by hand, on top of those of the vacations.
export const DEMO_COUNTRY_MARKS: readonly DemoCountryMark[] = [
  { personId: "demo-inger", countryKey: "276", status: "visited", year: 1978 },
  { personId: "demo-inger", countryKey: "250", status: "visited", year: 1983 },
  { personId: "demo-inger", countryKey: "352", status: "wishlist", year: null },
  { personId: "demo-maja", countryKey: "554", status: "wishlist", year: null },
  { personId: "demo-maja", countryKey: "604", status: "wishlist", year: null },
  { personId: "demo-jonas", countryKey: "124", status: "wishlist", year: null },
  { personId: "demo-jonas", countryKey: "554", status: "wishlist", year: null },
  { personId: "demo-freja", countryKey: "410", status: "wishlist", year: null },
  { personId: "demo-emil", countryKey: "404", status: "wishlist", year: null },
  { personId: "demo-maja", countryKey: "276", status: "visited", year: 2004 },
  { personId: "demo-jonas", countryKey: "826", status: "visited", year: 2003 },
];
