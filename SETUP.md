# PriceQuest setup and submission

## 1. Run it in WSL

Unzip the starter archive into a new project directory. Open a terminal in the directory containing package.json. Use Node 22.13 or later. No CheapShark account or API key is needed.

```bash
node -v
npm install
npm test
npm run test:api
```

The first test uses an isolated in-memory model. The API check makes real CheapShark requests. If CheapShark appeared in a course example or project, get instructor approval before using it.

If you already have local MongoDB running on port 27017, the default database is `pricequest`. Otherwise start your local MongoDB service or configure Atlas below.

```bash
npm run test:db
npm start
```

The database check creates and drops its own randomly named test collection. The server waits for MongoDB before listening. Open [PriceQuest](http://localhost:3000). Use Ctrl+C to stop.

## 2. Set up the new Atlas connection

1. In [Atlas](https://cloud.mongodb.com/), create a [new database user](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/) for this project. Grant read and write access to the `pricequest` database. Use a separate password.
2. If testing Atlas locally, add your current IP to the [project IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/).
3. From Connect → Drivers, copy the Node.js connection string. Substitute the new credentials and put `pricequest` after the host slash before the question mark. Percent-encode any reserved characters in the username and password.
4. To use Atlas locally, copy `.env.example` to `.env` and replace the value of `MONGODB_URI` in that file. Keep the real URI out of the README, source code, video and ZIP. Restart the app after changing it.

## 3. Deploy

1. Create a new private GitHub repository for this app. Commit the project files, including the lock file produced by npm install. Check that `.env` and `node_modules` are excluded. Keep your previous course deployment separate.
2. On [Render](https://render.com/docs/deploy-node-express-app), choose New → Web Service and connect that repository. Use the directory containing package.json as the service root. Select Node, set the build command to `npm install` and the start command to `npm start`.
3. Add `MONGODB_URI` with the new Atlas URI and `NODE_ENV` with the value `production` to the service environment. Let Render set PORT. For a local HTTP session leave NODE_ENV unset.
4. Copy all the service's [outbound IP ranges](https://render.com/docs/outbound-ip-addresses) from Connect → Outbound into the Atlas IP access list. Redeploy if the first connection timed out.
5. Open the public HTTPS URL. Search, save and refresh a game there. Each browser uses its own watchlist cookie, so a local watchlist will not transfer to the deployment. Clearing cookies also disconnects the list.

## 4. Record a short demo

Use the deployed app and real prices. Audio is optional. Avoid showing account pages or secrets.

- Show the deals page, change the price filter, then reset to All prices.
- Search for Portal or another game. Open a result with multiple stores and show the current offers and historical low.
- Enter the best current price as the target, add a short note and save it.
- Open Watchlist and refresh the browser to show persistence. Look for Target met. Edit the target to a lower value, save and show the change.
- Remove a saved game. End on Discover.

## 5. Submit by Tuesday, December 15, 2026 at 11:55 PM Eastern

1. Upload the recording to YouTube with a link graders can open. A missing video prevents grading.
2. Replace `REPLACE_YOUTUBE_URL` and `REPLACE_DEPLOYMENT_URL` in README.md with the two full HTTPS links. Test both in a private window and commit the updated README.
3. In WSL run `python3 package_submission.py`. It checks the two link fields and creates a ZIP from the listed project files. If you add files, update the list in the script too. The submission archive omits this guide, the packaging helper, node_modules and the private .env file.
4. Upload **PriceQuest-submission.zip** to **Final Exam Project**. Download the submitted copy, open it and check the README, package.json, server files, public, routes, models and test directories. Verify a clean npm install in an extracted copy. Only the last upload counts.
