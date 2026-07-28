import type { Airport, Airplane, City, Flight, Booking, AuthUser } from '@/types';

export const demoCities: City[] = [
  { id: 1, name: 'Mumbai' },
  { id: 2, name: 'Delhi' },
  { id: 3, name: 'Bengaluru' },
  { id: 4, name: 'Chennai' },
  { id: 5, name: 'Kolkata' },
  { id: 6, name: 'Hyderabad' },
  { id: 7, name: 'Pune' },
  { id: 8, name: 'Goa' },
  { id: 9, name: 'Jaipur' },
  { id: 10, name: 'Lucknow' },
];

export const demoAirports: Airport[] = [
  { id: 1, name: 'Chhatrapati Shivaji Intl', code: 'BOM', address: 'Mumbai, MH', cityId: 1, city: demoCities[0] },
  { id: 2, name: 'Indira Gandhi Intl', code: 'DEL', address: 'New Delhi, DL', cityId: 2, city: demoCities[1] },
  { id: 3, name: 'Kempegowda Intl', code: 'BLR', address: 'Bengaluru, KA', cityId: 3, city: demoCities[2] },
  { id: 4, name: 'Chennai Intl', code: 'MAA', address: 'Chennai, TN', cityId: 4, city: demoCities[3] },
  { id: 5, name: 'Netaji Subhash Intl', code: 'CCU', address: 'Kolkata, WB', cityId: 5, city: demoCities[4] },
  { id: 6, name: 'Rajiv Gandhi Intl', code: 'HYD', address: 'Hyderabad, TS', cityId: 6, city: demoCities[5] },
  { id: 7, name: 'Pune Intl', code: 'PNQ', address: 'Pune, MH', cityId: 7, city: demoCities[6] },
  { id: 8, name: 'Dabolim Airport', code: 'GOI', address: 'Goa, GA', cityId: 8, city: demoCities[7] },
  { id: 9, name: 'Jaipur Intl', code: 'JAI', address: 'Jaipur, RJ', cityId: 9, city: demoCities[8] },
  { id: 10, name: 'Chaudhary Charan Intl', code: 'LKO', address: 'Lucknow, UP', cityId: 10, city: demoCities[9] },
];

export const demoAirplanes: Airplane[] = [
  { id: 1, modelNumber: 'A320', capacity: 180 },
  { id: 2, modelNumber: 'A380', capacity: 555 },
  { id: 3, modelNumber: 'B737', capacity: 160 },
  { id: 4, modelNumber: 'B787', capacity: 290 },
  { id: 5, modelNumber: 'A350', capacity: 325 },
];

function dateAt(dayOffset: number, hours: number, minutes: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

export const demoFlights: Flight[] = [
  { id: 1, flightNumber: 'UK 808', airplaneId: 2, departureAirportId: 'BLR', arrivalAirportId: 'DEL', departureTime: dateAt(1, 9, 15), arrivalTime: dateAt(1, 11, 30), price: 4200, boardingGate: '12A', totalSeats: 150, airplaneDetails: demoAirplanes[1], departureAirport: demoAirports[2], arrivalAirport: demoAirports[1] },
  { id: 2, flightNumber: 'AI 102', airplaneId: 1, departureAirportId: 'BLR', arrivalAirportId: 'DEL', departureTime: dateAt(1, 14, 5), arrivalTime: dateAt(1, 16, 45), price: 3800, boardingGate: '7B', totalSeats: 92, airplaneDetails: demoAirplanes[0], departureAirport: demoAirports[2], arrivalAirport: demoAirports[1] },
  { id: 3, flightNumber: '6E 204', airplaneId: 3, departureAirportId: 'BLR', arrivalAirportId: 'DEL', departureTime: dateAt(1, 6, 30), arrivalTime: dateAt(1, 9, 0), price: 3100, boardingGate: '3C', totalSeats: 40, airplaneDetails: demoAirplanes[2], departureAirport: demoAirports[2], arrivalAirport: demoAirports[1] },
  { id: 4, flightNumber: 'SG 815', airplaneId: 4, departureAirportId: 'BLR', arrivalAirportId: 'DEL', departureTime: dateAt(1, 19, 20), arrivalTime: dateAt(1, 21, 50), price: 5600, boardingGate: '18D', totalSeats: 120, airplaneDetails: demoAirplanes[3], departureAirport: demoAirports[2], arrivalAirport: demoAirports[1] },

  { id: 5, flightNumber: 'UK 120', airplaneId: 1, departureAirportId: 'BOM', arrivalAirportId: 'DEL', departureTime: dateAt(1, 8, 0), arrivalTime: dateAt(1, 10, 15), price: 4500, boardingGate: '5A', totalSeats: 85, airplaneDetails: demoAirplanes[0], departureAirport: demoAirports[0], arrivalAirport: demoAirports[1] },
  { id: 6, flightNumber: 'AI 404', airplaneId: 5, departureAirportId: 'BOM', arrivalAirportId: 'BLR', departureTime: dateAt(1, 7, 45), arrivalTime: dateAt(1, 9, 30), price: 2900, boardingGate: '2B', totalSeats: 200, airplaneDetails: demoAirplanes[4], departureAirport: demoAirports[0], arrivalAirport: demoAirports[2] },
  { id: 7, flightNumber: '6E 511', airplaneId: 3, departureAirportId: 'DEL', arrivalAirportId: 'GOI', departureTime: dateAt(2, 11, 10), arrivalTime: dateAt(2, 13, 40), price: 5200, boardingGate: '9C', totalSeats: 65, airplaneDetails: demoAirplanes[2], departureAirport: demoAirports[1], arrivalAirport: demoAirports[7] },
  { id: 8, flightNumber: 'SG 330', airplaneId: 2, departureAirportId: 'HYD', arrivalAirportId: 'MAA', departureTime: dateAt(2, 16, 0), arrivalTime: dateAt(2, 17, 20), price: 2400, boardingGate: '11A', totalSeats: 310, airplaneDetails: demoAirplanes[1], departureAirport: demoAirports[5], arrivalAirport: demoAirports[3] },
  { id: 9, flightNumber: 'AI 778', airplaneId: 4, departureAirportId: 'CCU', arrivalAirportId: 'BLR', departureTime: dateAt(2, 10, 30), arrivalTime: dateAt(2, 13, 5), price: 4800, boardingGate: '14B', totalSeats: 110, airplaneDetails: demoAirplanes[3], departureAirport: demoAirports[4], arrivalAirport: demoAirports[2] },
  { id: 10, flightNumber: 'UK 909', airplaneId: 1, departureAirportId: 'PNQ', arrivalAirportId: 'DEL', departureTime: dateAt(3, 17, 15), arrivalTime: dateAt(3, 19, 30), price: 4100, boardingGate: '6D', totalSeats: 75, airplaneDetails: demoAirplanes[0], departureAirport: demoAirports[6], arrivalAirport: demoAirports[1] },
  { id: 11, flightNumber: '6E 622', airplaneId: 3, departureAirportId: 'JAI', arrivalAirportId: 'BOM', departureTime: dateAt(3, 12, 0), arrivalTime: dateAt(3, 13, 35), price: 3300, boardingGate: '4A', totalSeats: 130, airplaneDetails: demoAirplanes[2], departureAirport: demoAirports[8], arrivalAirport: demoAirports[0] },
  { id: 12, flightNumber: 'AI 256', airplaneId: 5, departureAirportId: 'BLR', arrivalAirportId: 'HYD', departureTime: dateAt(1, 15, 50), arrivalTime: dateAt(1, 16, 55), price: 2100, boardingGate: '8C', totalSeats: 280, airplaneDetails: demoAirplanes[4], departureAirport: demoAirports[2], arrivalAirport: demoAirports[5] },
];

export const demoBookings: Booking[] = [
  { id: 1001, flightId: 6, userId: 1, status: 'booked', noOfSeats: 2, totalCost: 5800, createdAt: dateAt(-3, 10, 0), updatedAt: dateAt(-3, 10, 5), flight: demoFlights.find((f) => f.id === 6) },
  { id: 1002, flightId: 12, userId: 1, status: 'booked', noOfSeats: 1, totalCost: 2100, createdAt: dateAt(-1, 14, 0), updatedAt: dateAt(-1, 14, 10), flight: demoFlights.find((f) => f.id === 12) },
  { id: 1003, flightId: 3, userId: 1, status: 'initiated', noOfSeats: 1, totalCost: 3100, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), flight: demoFlights.find((f) => f.id === 3) },
];

export const demoUser: AuthUser = {
  id: 1,
  email: 'traveler@skyhaven.com',
  roles: ['customer', 'admin'],
};

export const demoToken = 'demo-jwt-token-for-preview';
