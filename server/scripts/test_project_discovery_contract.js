const test = require('node:test');
const assert = require('node:assert/strict');
const Property = require('../src/models/property.model');
const Project = require('../src/models/project.model');
const User = require('../src/models/user.model');

// These read-only controller tests do not need a database or Firebase.
const firebasePath = require.resolve('../src/config/firebase');
require.cache[firebasePath] = { id: firebasePath, filename: firebasePath, loaded: true, exports: {} };
const propertyApi = require('../src/controllers/user/property.controller');
const projectApi = require('../src/controllers/user/project.controller');

const location = { type: 'Point', coordinates: [77.39, 28.53] };
const builder = { _id: 'builder-1', role: 'builder' };
const owner = { _id: 'owner-1', role: 'owner' };
const builderProperty = {
  _id: 'property-1', title: 'Builder property', owner: builder, location,
  listingFor: 'Sale', listingAs: 'Developer / Builder', userRole: 'builder',
  price: 6000000, approvalStatus: 'approved', isLive: true,
};
const resale = {
  ...builderProperty, _id: 'property-2', title: 'Owner resale', owner,
  listingFor: 'Resale', listingAs: 'Owner', userRole: 'owner',
};
const rental = {
  ...resale, _id: 'property-3', title: 'Owner rental', listingFor: 'Rent',
};
const project = {
  _id: 'project-1', projectName: 'Admin project', developer: builder,
  approvalStatus: 'approved', isLive: true, location, projectType: 'Residential',
  bhkConfigurations: [{ bhkType: '2 BHK', minPrice: 7200000 }],
};

function search(rows, onSelect = () => {}) {
  return {
    populate() { return this; },
    sort() { return this; },
    skip() { return this; },
    limit() { return this; },
    select(fields) { onSelect(fields); return this; },
    lean() { return Promise.resolve(rows); },
    then(resolve, reject) { return Promise.resolve(rows).then(resolve, reject); },
  };
}

async function call(controller, query = {}) {
  const result = {};
  await controller({ query }, {
    status(code) { result.code = code; return this; },
    json(body) { result.body = body; return this; },
  }, (err) => { throw err; });
  assert.equal(result.code, 200);
  return result.body;
}

function checkProject(card) {
  assert.equal(card.listingAs, 'Developer / Builder');
  assert.equal(card.postedByRole, 'Builder');
  assert.equal(card.userRole, 'builder');
  assert.equal(card.listingFor, 'Sale');
  assert.equal(card.displayListingFor, 'Sale');
  assert.equal(card.isResale, false);
  assert.equal(card.isProject, true);
  assert.equal(card.listingType, 'project');
  assert.deepEqual(card.location, location);
  assert.equal('adminNote' in card, false);
}

test('Explore Map labels standalone admin projects as Builder sales without misclassifying resale or rental', async (t) => {
  t.mock.method(Property, 'find', () => search([builderProperty, resale, rental]));
  t.mock.method(Project, 'find', (query) => {
    assert.equal(query.approvalStatus, 'approved');
    assert.equal(query.isLive, true);
    assert.deepEqual(query.isSold, { $ne: true });
    return search([project], (fields) => assert.equal(fields, '-adminNote'));
  });
  const map = await call(propertyApi.getExploreNearMeProperties, { lat: 28.53, lng: 77.39 });
  const get = id => map.data.properties.find((p) => p._id === id);
  const card = get(project._id);
  checkProject(card);
  assert.equal(card.id, 'project-project-1');
  assert.equal(get(builderProperty._id).listingAs, card.listingAs);
  assert.equal(get(builderProperty._id).isResale, false);
  assert.equal(get(resale._id).isResale, true);
  assert.equal(get(rental._id).isRent, true);
});

test('New Projects and public Projects use the same Builder classification without changing IDs', async (t) => {
  t.mock.method(User, 'find', () => search([builder]));
  t.mock.method(Property, 'find', () => search([builderProperty]));
  t.mock.method(Property, 'countDocuments', async () => 1);
  t.mock.method(Project, 'find', () => search([{...project, adminNote: 'private'}]));
  const sections = await call(propertyApi.getNewProjectsProperties, { lat: 28.53, lng: 77.39 });
  const card = sections.data.properties.find((p) => p._id === project._id);
  checkProject(card);
  assert.equal(card.id, project._id);
  assert.ok(sections.data.properties.some((p) => p._id === builderProperty._id));
  const projects = await call(projectApi.getAllProjects);
  checkProject(projects.data.projects[0]);
  assert.equal(projects.data.projects[0]._id, project._id);
});


test('the app commercial Sale request returns sale and resale without a server error', async (t) => {
  t.mock.method(Property, 'find', (query) => {
    assert.match('Commercial', query.category);
    assert.match('Sale', query.listingFor);
    assert.match('Resale', query.listingFor);
    assert.equal(query.listingFor.test('Rent'), false);
    return search([{ ...resale, category: 'Commercial' }]);
  });
  t.mock.method(Property, 'countDocuments', async () => 1);
  const response = await call(propertyApi.getAllProperties, {
    category: 'commercial', listingFor: 'Sale', page: '1', limit: '5',
  });
  assert.equal(response.data.properties.length, 1);
  assert.equal(response.data.properties[0].category, 'Commercial');
});

const { locationPattern, keywordConditions, addLocationFilter } = require('../src/utils/listingLocation.helper');

test('Mumbai city and keyword match existing regional labels without relabeling listings', () => {
  const matching = ['Mumbai', 'Mira Road', 'Mira-Bhayander', 'Mira Bhayandar', 'Thane', 'Navi Mumbai'];
  const notMatching = ['Pune', 'New Delhi', 'Thaneville', 'Mumbaiabad'];
  for (const label of matching) {
    assert.ok(locationPattern('mumbai').test(label), label);
    assert.ok(keywordConditions('Mumbai', ['title']).some(({city}) => city?.test(label)), label);
  }
  for (const label of notMatching) assert.equal(locationPattern('Mumbai').test(label), false, label);
  assert.ok(locationPattern('Mira Bhayandar').test('Mira-Bhayander'));
  assert.equal(locationPattern('Mira Bhayandar').test('Thane'), false);
  assert.equal(keywordConditions('7/11 (Sky)', ['projectName'])[0].projectName.test('7/11 (Sky) View'), true);
  assert.equal(locationPattern('.*').test('Mumbai'), false);
  const old = { projectStatus: 'Ready to Move' };
  const filter = { approvalStatus: 'approved', isLive: true, $and: [old] };
  addLocationFilter(filter, 'Mumbai, Maharashtra');
  assert.equal(filter.$and[0], old);
  assert.ok(filter.$and[1].$or[0].city.test('Mira-Bhayander'));
  addLocationFilter(filter, 'All Cities');
  assert.equal(filter.$and.length, 2);
});
test('both New Projects collections receive Mumbai city and keyword filters', async (t) => {
  t.mock.method(User, 'find', () => search([builder]));
  t.mock.method(Property, 'find', (filter) => {
    assert.ok(filter.$and.some(c => c.$or?.some(x => x.city?.test('Mira Bhayandar'))));
    assert.equal(filter.approvalStatus, 'approved');
    return search([builderProperty]);
  });
  t.mock.method(Property, 'countDocuments', async () => 1);
  t.mock.method(Project, 'find', (filter) => {
    assert.ok(filter.$and.some(c => c.$or?.some(x => x.city?.test('Mira-Bhayander'))));
    assert.equal(filter.isLive, true);
    return search([project]);
  });
  const out = await call(propertyApi.getNewProjectsProperties, { city: 'mumbai', search: 'mumbai' });
  assert.equal(out.data.properties.length, 2);
});

