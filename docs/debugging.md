# Debugging notes

## Category field accessible name

Playwright could open the Add equipment dialog and fill the name and code, but its exact Category label matched zero controls. The field originally wrapped the label, select, and option text together. The shared field now points its native control to the visible label using `aria-labelledby` and to any help text using `aria-describedby`. The equipment flows wait for available category options and select one by its label.

## Dashboard chart build

The first Vite build stopped at the closing tag of the chart. The transform error pointed to the nested chart options, where the JSX expression needed another closing brace. Formatting and rebuilding caught the mismatch. The dashboard is also loaded as a separate route chunk, which keeps Chart.js outside the initial login bundle.

## Transaction rollback exercise

The MySQL integration suite adds a temporary constraint in the separate test schema to reject one damaged-return event. The API responds with a generic 500, and the original loan and equipment remain borrowed and ready. This demonstrates why the loan update, equipment status change, and timeline insert belong in one transaction. The test removes its constraint in cleanup.
