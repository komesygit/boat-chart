# Boat Chart

A phone chart page for boat jobs: satellite, the official AHO chart and OpenSeaMap beacons, live GPS
with speed in knots, 6 knot zone warnings, the planned route and an ETA to the next stop, and
time stamps with a GPX track to prove job times.

Not for navigation. The boat's own chart plotter stays the primary.

The page holds no job details. A job is opened from a link made by the quoter (`chart.py link`),
which carries the route in the part of the address after `#`, and browsers never send that part to
the server. Track and stamps stay on the phone.

Since Thu 24 Dec 2026 it also has a job list (More, Jobs) and a chart that works with no signal.

Everything here except this file and `CLAUDE.md` is built by `boat-chart-app/build_app.py` in the private quoter project; edit there,
not here. A file changed by hand here is overwritten, and `sw.js` must match the files or phones keep the old copy.

Offline chart: Copyright The State of Queensland, Department of Transport and Main Roads (Maritime Safety Queensland), Beacon to Beacon
Guides, CC BY 4.0, altered. Full credit and disclaimer: More, Map credits.
