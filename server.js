import app from './app.js';

const port = process.env.PORT || 3000;

app.listen(port, (err) => {
  if (err) throw err; // Express 5 reports a busy port here
  console.log(`PulseGym: http://localhost:${port}`);
});
