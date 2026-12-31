import { addIcon, removeIcon } from "obsidian";

// Obsidian custom icons use a 100-unit square. The wash and outline share
// currentColor so these also work on small blocks and selected rows.
const artwork = {
  work: ["M10 28H90V82H10Z", "M10 28H90V82H10ZM34 28V16H66V28M10 43Q50 65 90 43M50 51V61"],
  meeting: ["M10 14H74V60H40L22 76V60H10Z", "M10 14H74V60H40L22 76V60H10ZM28 36H55M90 40V76H80V89L62 76H49"],
  health: ["M50 87L16 53C-7 22 30 0 50 27C70 0 107 22 84 53Z", "M50 87L16 53C-7 22 30 0 50 27C70 0 107 22 84 53ZM28 49H40L47 36L55 61L62 49H72"],
  exercise: ["M18 29H33V71H18ZM67 29H82V71H67Z", "M18 29H33V71H18ZM67 29H82V71H67ZM33 50H67M7 44V56M93 44V56"],
  rest: ["M68 84A39 39 0 0 1 36 12Q25 67 88 62Q82 78 68 84Z", "M68 84A39 39 0 0 1 36 12Q25 67 88 62Q82 78 68 84ZM69 11V39M55 25H83"],
  personal: ["M50 10A40 40 0 1 0 50 90A40 40 0 1 0 50 10", "M50 10A40 40 0 1 0 50 90A40 40 0 1 0 50 10ZM50 26A13 13 0 1 0 50 52A13 13 0 1 0 50 26ZM22 77Q50 47 78 77"],
  home: ["M12 43L50 11L88 43V86H12Z", "M7 47L50 11L93 47M16 42V86H84V42M39 86V57H61V86"],
  family: ["M9 43L50 11L91 43V85H9Z", "M9 43L50 11L91 43V85H9ZM50 72L35 57C26 45 42 36 50 47C58 36 74 45 65 57Z"],
  baby: ["M17 36H84V60Q50 104 17 60Z", "M24 35A26 26 0 0 1 76 35M17 36H84V60Q50 104 17 60ZM34 36V47A16 16 0 0 0 66 47V36M17 58L55 81M84 58L45 81"],
  errands: ["M19 35H81L88 86H12Z", "M19 35H81L88 86H12ZM34 44V28A16 16 0 0 1 66 28V44"],
  focus: ["M50 20A30 30 0 1 0 50 80A30 30 0 1 0 50 20", "M30 10H10V30M70 10H90V30M90 70V90H70M10 70V90H30M50 34A16 16 0 1 0 50 66A16 16 0 1 0 50 34Z"],
  reading: ["M50 28Q28 14 10 20V78Q28 72 50 86Z", "M50 28Q28 14 10 20V78Q28 72 50 86Q72 72 90 78V20Q72 14 50 28V86"],
  break: ["M12 33H71V53Q71 88 41 88Q12 88 12 53Z", "M12 33H71V53Q71 88 41 88Q12 88 12 53ZM71 39Q107 39 86 61L70 65M30 11V17M52 11V17"],
  outdoors: ["M5 84L39 17L73 84Z", "M5 84L39 17L73 84ZM24 47L39 55L54 47M58 54L70 33L95 84H73"],
  creative: ["M15 64L66 13L87 34L36 85L10 90Z", "M15 64L66 13L87 34L36 85L10 90ZM55 24L76 45M15 64L36 85"],
  social: ["M10 16H90V71H57L33 89V71H10Z", "M10 16H90V71H57L33 89V71H10ZM30 43H31M50 43H51M70 43H71"],
};

export const categoryIcons = Object.keys(artwork).map(name => "tasktime-" + name);

export function registerCategoryIcons() {
  for (const [name, [wash, outline]] of Object.entries(artwork)) {
    addIcon("tasktime-" + name, `<g>
      <path d="${wash}" stroke="none" fill="currentColor" fill-opacity="0.24"/>
      <path d="${outline}" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    </g>`);
  }
}

export function unregisterCategoryIcons() {
  for (const id of categoryIcons) removeIcon(id);
}
