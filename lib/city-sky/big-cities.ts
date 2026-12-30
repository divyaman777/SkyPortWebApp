/** The cities that have a page of their own, by continent. Names as in the list of cities (public/data/cities.json). */

import type { Place } from '../tonight/evening';

export interface CityRegion { name: string; cities: [country: string, names: string[]][] }

export const REGIONS: CityRegion[] = [
  {
    name: 'India',
    cities: [['IN', [
      'Mumbai', 'Delhi', 'Bengaluru', 'Hyderabad', 'Chennai', 'Kolkata', 'Pune', 'Ahmedabad', 'Jaipur', 'Surat', 'Lucknow', 'Kanpur', 'Nagpur', 'Indore', 'Bhopal',
      'Visakhapatnam', 'Patna', 'Vadodara', 'Nashik', 'Ludhiana', 'Agra', 'Varanasi', 'Ranchi', 'Bhubaneswar', 'Kochi', 'Coimbatore', 'Thiruvananthapuram', 'Mysuru', 'Chandigarh', 'Guwahati',
    ]]],
  },
  {
    name: 'Asia',
    cities: [
      ['PK', ['Karachi', 'Lahore', 'Islamabad']], ['BD', ['Dhaka']], ['LK', ['Colombo']], ['NP', ['Kathmandu']], ['AE', ['Dubai', 'Abu Dhabi']], ['SA', ['Riyadh']], ['QA', ['Doha']],
      ['IL', ['Tel Aviv']], ['TR', ['Istanbul', 'Ankara']], ['IR', ['Tehran']], ['TH', ['Bangkok']], ['SG', ['Singapore']], ['MY', ['Kuala Lumpur']], ['ID', ['Jakarta']], ['PH', ['Manila']],
      ['VN', ['Ho Chi Minh City', 'Hanoi']], ['HK', ['Hong Kong']], ['TW', ['Taipei']], ['KR', ['Seoul']], ['JP', ['Tokyo', 'Osaka']], ['CN', ['Shanghai', 'Beijing']],
    ],
  },
  {
    name: 'Europe',
    cities: [
      ['GB', ['London', 'Manchester', 'Birmingham', 'Glasgow']], ['IE', ['Dublin']], ['FR', ['Paris', 'Lyon']], ['DE', ['Berlin', 'Hamburg', 'Munich']], ['NL', ['Amsterdam']], ['BE', ['Brussels']],
      ['ES', ['Madrid', 'Barcelona']], ['PT', ['Lisbon']], ['IT', ['Rome', 'Milan']], ['CH', ['Zürich']], ['AT', ['Vienna']], ['CZ', ['Prague']], ['PL', ['Warsaw']], ['HU', ['Budapest']],
      ['GR', ['Athens']], ['RO', ['Bucharest']], ['DK', ['Copenhagen']], ['UA', ['Kyiv']],
    ],
  },
  {
    name: 'North America',
    cities: [
      ['US', ['New York City', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix', 'Philadelphia', 'San Antonio', 'San Diego', 'Dallas', 'Austin', 'San Francisco', 'Seattle', 'Denver', 'Washington', 'Boston', 'Atlanta', 'Miami', 'Orlando', 'Las Vegas', 'Minneapolis']],
      ['CA', ['Toronto', 'Montréal', 'Vancouver', 'Calgary']], ['MX', ['Mexico City', 'Guadalajara']],
    ],
  },
  { name: 'South America', cities: [['BR', ['São Paulo', 'Rio de Janeiro']], ['AR', ['Buenos Aires']], ['CL', ['Santiago']], ['CO', ['Bogotá']], ['PE', ['Lima']]] },
  { name: 'Africa', cities: [['EG', ['Cairo']], ['NG', ['Lagos']], ['KE', ['Nairobi']], ['ZA', ['Johannesburg', 'Cape Town']], ['MA', ['Casablanca']], ['ET', ['Addis Ababa']]] },
  { name: 'Australia and New Zealand', cities: [['AU', ['Sydney', 'Melbourne', 'Brisbane', 'Perth', 'Adelaide']], ['NZ', ['Auckland']]] },
];

/** A page name that can be typed: "são-paulo" would not be. */
export const slugOf = (name: string): string =>
  name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const EARTH_RADIUS_KM = 6371;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

export const kmApart = (a: Place, b: Place): number =>
  EARTH_RADIUS_KM * Math.acos(Math.min(1, Math.sin(radians(a.lat)) * Math.sin(radians(b.lat)) + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.cos(radians(a.lon - b.lon))));
