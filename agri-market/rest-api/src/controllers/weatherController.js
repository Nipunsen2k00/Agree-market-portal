const { getWeather } = require('../services/weatherService');
const { DISTRICT_NAMES } = require('../utils/districts');

// GET /api/weather/districts
function districts(req, res) {
  res.json({ success: true, data: DISTRICT_NAMES });
}

// GET /api/weather/:district
async function byDistrict(req, res) {
  res.json({ success: true, data: await getWeather(req.params.district) });
}

module.exports = { districts, byDistrict };
