// The 2027 Cancer Literature Review Competition: dates, prizes, judges and winners.
// The page at /competition reads this file, so edit here and leave the layout alone.
// `npm run check` (also run before every build) checks this file for typos.

const competition = {
  // Shown in order. To add the workshop or the info session once its date is set, add a line
  // in the right place, for example:
  //   { label: "Workshop and Q&A session", date: "<weekday, month day, 2027>" },
  keyDates: [
    { label: "Submissions open", date: "Saturday, January 9, 2027" },
    { label: "Submission deadline", date: "Saturday, March 6, 2027 at 11:59 PM EST" },
    { label: "Judging", date: "March 7 to April 3, 2027" },
    { label: "Results emailed to participants", date: "Saturday, April 10, 2027" },
    { label: "Winners announced publicly", date: "Tuesday, April 13, 2027" },
  ],

  // The paper submission form. Leave empty until the form is released; once a link is here,
  // the page shows a "Submit your paper" button.
  submissionFormUrl: "",

  // One card per entry. To add a prize, add a line to `items`.
  prizes: [
    {
      place: "1st place",
      items: [
        "Paper featured on the curingwithCARE website and social media",
        "Guaranteed publication in Pathways: Stanford Journal of Public Health (high school issue)",
        "Certificate of First Place",
      ],
    },
    {
      place: "2nd and 3rd place",
      items: [
        "Paper featured on the curingwithCARE website and social media",
        "Guaranteed publication in Pathways: Stanford Journal of Public Health (high school issue)",
        "Certificate of Placement",
      ],
    },
    {
      place: "4th to 10th",
      items: ["Featured on the curingwithCARE website", "Certificate of Distinction"],
    },
    {
      place: "All participants",
      items: ["Certificate of Participation", "10 volunteer hours"],
    },
  ],

  // `title` is optional: a judge without one shows as a name only.
  judges: [
    {
      name: "Hoda Badr, PhD",
      title: "J. Ewing Mears Endowed Professor and Director, Division of Population Science, Sidney Kimmel Medical College, Thomas Jefferson University",
    },
    {
      name: "Zeinab Baba, DrPH, MS, CPH",
      title: "Associate Professor and BSPH Program Director, Department of Public Health Sciences, West Chester University",
    },
    // Title not confirmed yet. Add `title: "..."` when it is.
    { name: "Amit Kumar, PhD" },
    { name: "Jeremy Ireland", title: "PhD Candidate, Penn State Health" },
    {
      name: "Lilianna Phan, PhD, MPH, MS",
      title: "Assistant Professor, Department of Community Health and Prevention, Dornsife School of Public Health, Drexel University",
    },
    {
      name: "Thersa Sweet, PhD, MPH",
      title: "Teaching Professor and Associate Chair, Dornsife School of Public Health, Drexel University",
    },
  ],

  // Empty until results are public (April 13, 2027). The page shows a "Winners" section only
  // when this list has entries. `place` is 1 to 10: 1 to 3 show as cards, 4 to 10 as honorable
  // mentions. `pdfUrl` is optional; put the PDF in public/research/ and link it like this:
  //   { place: 1, title: "Paper title", author: "First Last", pdfUrl: "/research/first-last-2027.pdf" },
  //   { place: 2, title: "Paper title", author: "First Last and First Last" },
  winners: [],
};

export default competition;
