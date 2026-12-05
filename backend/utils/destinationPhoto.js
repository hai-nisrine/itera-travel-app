// Each destination gets a default cover photo (the files in frontend/public/trips/, same as migration 010).
const PHOTOS = {
    agadir: '/trips/agadir-beach.jpg',
    casablanca: '/trips/casablanca.jpg',
    chefchaouen: '/trips/chefchaouen.jpg',
    essaouira: '/trips/essaouira-riad.jpg',
    fes: '/trips/fes.jpg',
    fez: '/trips/fes.jpg',
    ifrane: '/trips/ifrane.jpg',
    marrakech: '/trips/marrakech.jpg',
    marrakesh: '/trips/marrakech.jpg',
    merzouga: '/trips/merzouga.jpg',
    ouarzazate: '/trips/ouarzazate.jpg',
    rabat: '/trips/rabat.jpg',
    tangier: '/trips/tangier.jpg',
    tanger: '/trips/tangier.jpg',
    toubkal: '/trips/toubkal.jpg',
    imlil: '/trips/toubkal.jpg'
};

// "Fès" -> "fes", so accents and capitals don't matter
const key = (name) => String(name ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

export function destinationPhoto(destination) {
    return PHOTOS[key(destination)] ?? null;
}
