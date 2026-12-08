// Curing with Care chapters, 2026–2027
// Source: "New All Members List 2026-2027" → Branch & Chapter list tab
// To update: edit this file only. Do not add emails or phone numbers.
// The website reads this file directly (see src/utils/chapters.js), so edits here go live on the next deploy.
// Optional per chapter: logo: "/chapters/<school>.png". Put a square PNG (512x512 or so, transparent or
// white background) in public/chapters/ first. Without a logo the Branches page shows the CARE logo instead.
// Confirmed with Director of Chapters (Isha V), 9/27/26. Upper St. Clair confirmed as new.

const chapters = [
  {
    region: "Altoona, PA",
    chapters: [
      { school: "Altoona Area High School", state: "PA", heads: ["Ryann Lantzy", "Kendy Lechner"] },
      { school: "State College Area High School", state: "PA", heads: ["Sophie Seidel"] },
    ],
  },
  {
    region: "Atlanta, GA",
    chapters: [
      { school: "Walton High School", state: "GA", heads: ["Haniya Dhanani"] },
    ],
  },
  {
    region: "Buffalo, NY",
    chapters: [
      { school: "Williamsville East High School", state: "NY", heads: ["Lucy Anders", "Molly Sutherland"] },
    ],
  },
  {
    region: "Cincinnati, OH",
    chapters: [
      { school: "Walnut Hills High School", state: "OH", heads: ["Sivanya Sivaruban"] },
    ],
  },
  {
    region: "Dubai, UAE",
    chapters: [
      { school: "GEMS Founders School Al Barsha", state: "UAE", heads: ["Arna Gupta"] },
    ],
  },
  {
    region: "Germantown, MD",
    chapters: [
      { school: "Northwest High School", state: "MD", heads: ["Valeria Majano", "Protikha Das"] },
    ],
  },
  {
    region: "Houston, TX",
    chapters: [
      { school: "West Brook High School", state: "TX", heads: ["Tina Huynh"] },
    ],
  },
  {
    region: "Hyderabad, India",
    chapters: [
      { school: "Hyderabad", state: "India", heads: ["Mohammed Aarish", "Aryan Pandey"], isNew: true },
    ],
  },
  {
    region: "Milwaukee, WI",
    chapters: [
      { school: "Brookfield Central High School", state: "WI", heads: ["Abigail Liu"] },
    ],
  },
  {
    region: "Greater Philadelphia Region",
    chapters: [
      { school: "Downingtown STEM Academy", state: "PA", heads: ["Shruthi Karri", "Snigdha Palnati"] },
      { school: "Archmere Academy", state: "DE", heads: ["Harlow Falone", "Caroline Wenger"], isNew: true },
    ],
  },
  {
    region: "Ontario, Canada",
    chapters: [
      { school: "Abbey Park High School", state: "ON, Canada", heads: ["Vania Sharma"], isNew: true },
    ],
  },
  {
    region: "Pittsburgh, PA",
    chapters: [
      { school: "North Allegheny", state: "PA", heads: ["Isha Vyawahare"] },
      { school: "Seneca Valley High School", state: "PA", heads: ["Soumil Mohanty"] },
      { school: "South Fayette High School", state: "PA", heads: ["Shrita Machineni"] },
      { school: "Upper St. Clair High School", state: "PA", heads: ["Aanya Agrawal", "Aadhya Agrawal"], isNew: true },
    ],
  },
  {
    region: "Roanoke, VA",
    chapters: [
      { school: "Roanoke High School", state: "VA", heads: ["Misri Karia"] },
    ],
  },
  {
    region: "New Jersey",
    chapters: [
      { school: "Hunterdon Central Regional High School", state: "NJ", heads: ["Ritika Vasanth"], isNew: true },
      { school: "Robbinsville High School", state: "NJ", heads: ["Sathvika Cheedella", "Anika Tripathi"] },
    ],
  },
  {
    region: "San Jose, CA",
    chapters: [
      { school: "Branham High School", state: "CA", heads: ["Megha Somayaji", "Sanviti Amarnath", "Esther Moon"] },
      { school: "Santa Teresa High School", state: "CA", heads: ["Stuti Puranik"] },
    ],
  },
  {
    region: "Irvine, CA",
    chapters: [
      { school: "Irvine Community Chapter", state: "CA", heads: ["Emy Reetoo"], note: "Not affiliated with a school" },
    ],
  },
  {
    region: "Seattle, WA",
    chapters: [
      { school: "Interlake High School", state: "WA", heads: ["Gyanvi Jaiswal", "Mehekpreet Kaur"] },
      { school: "Jackson High School", state: "WA", heads: ["Raaga Egamamidi"] },
      { school: "Lake Stevens High School", state: "WA", heads: ["Vishvath Vinesh"] },
      { school: "North Creek High School", state: "WA", heads: ["Varalika Konduri", "Shrita Kopparthi"] },
      { school: "Redmond High School", state: "WA", heads: ["Prisha Aravat", "Evelyn Ma"] },
    ],
  },
];

export default chapters;
