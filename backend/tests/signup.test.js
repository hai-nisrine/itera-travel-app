import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSignup, NEEDS } from '../validators/signupValidator.js';

const traveler = { role: 'traveler', name: 'Sara', email: ' Sara@Mail.com ', password: 'Passw0rd!' };
const agency = {
    role: 'organizer',
    agency_name: 'Atlas Trips',
    contact_name: 'Manal',
    city: 'Marrakech',
    phone: '+212600000000',
    email: 'manal@atlas.ma',
    password: 'Passw0rd!'
};

test('signup rejects an unknown role', () => {
    assert.ok(validateSignup({ ...traveler, role: 'admin' }).error);
});

test('signup rejects a short password', () => {
    assert.ok(validateSignup({ ...traveler, password: 'short' }).error);
});

test('traveler signup needs a name', () => {
    assert.ok(validateSignup({ ...traveler, name: '  ' }).error);
});

test('traveler signup cleans the email and fills all 7 needs', () => {
    const { data } = validateSignup({ ...traveler, needs: { wheelchair_mobility_accessible: true } });
    assert.equal(data.email, 'sara@mail.com');
    assert.equal(Object.keys(data.needs).length, NEEDS.length);
    assert.equal(data.needs.wheelchair_mobility_accessible, true);
    assert.equal(data.needs.visual_assistance, false);
});

test('organizer signup needs agency name, contact name, city and phone', () => {
    assert.ok(validateSignup({ ...agency, city: '' }).error);
    assert.ok(validateSignup({ ...agency, agency_name: undefined }).error);
});

test('valid organizer signup passes', () => {
    const { data, error } = validateSignup(agency);
    assert.equal(error, undefined);
    assert.equal(data.role, 'organizer');
    assert.equal(data.agency_name, 'Atlas Trips');
});

test('signup rejects fields longer than the database allows', () => {
    assert.ok(validateSignup({ ...agency, agency_name: 'x'.repeat(151) }).error);
});
