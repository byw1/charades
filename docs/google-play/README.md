# Google Play release kit

Everything needed to put Charades on Google Play. The app code is Android-ready;
what's left is account setup in Play Console, which only the account owner can do.

## What's in this folder

| File | Where it goes in Play Console |
| --- | --- |
| `en-US/title.txt` | Store listing → App name (29 of 30 characters) |
| `en-US/short_description.txt` | Store listing → Short description (77 of 80) |
| `en-US/full_description.txt` | Store listing → Full description |
| `en-US/release_notes.txt` | Release → Release notes |
| `icon-512.png` | Store listing → App icon (512 × 512) |
| `feature-graphic.png` | Store listing → Feature graphic (1024 × 500) |

The icon and feature graphic are made by `python3 scripts/play-graphics.py`.
Phone screenshots (at least 2, ideally 4 to 8) have to come from an Android phone
or emulator, since Play rejects screenshots that show an iPhone.

## Steps, in order

1. **Developer account.** Sign up at https://play.google.com/console/signup.
   One-time $25 fee and an ID check, which can take a few days.
   A *personal* account made after November 2023 must run a closed test with
   at least 12 testers opted in for 14 days in a row before it can publish to
   everyone. An *organization* account (needs a D-U-N-S number) skips that.
2. **Create the app.** Play Console → Create app. Name "Charades: Make Your Own
   Decks", Game, Free. Package name comes from the first upload:
   `com.bywilliaml.charades`.
3. **First build.** On the Mac, in the project folder:
   `npm run play`. When asked to generate a new Android keystore, answer **Y**
   (EAS keeps it safe; never lose it, it signs every future update).
   This uses roughly 10 to 15 minutes of the Expo build allowance.
4. **First upload by hand.** Download the `.aab` from the build page on
   expo.dev and upload it in Play Console → Testing → Internal testing →
   Create release. Google requires the very first upload to be manual.
5. **Service account key**, so later builds upload themselves. Follow
   https://docs.expo.dev/submit/android/ ("Create a Google Service Account key"),
   then add the JSON key on expo.dev → Credentials → Android →
   com.bywilliaml.charades → Google service account key.
   After this, the "Ship to Google Play" workflow on expo.dev (manual only) or
   `npm run play` then `npm run play:submit` builds and uploads to internal
   testing as a draft.
6. **App content** (Play Console → Policy → App content). Suggested answers:
   - Privacy policy: https://bywilliaml.com/charades/privacy
   - Ads: No ads.
   - App access: All functionality available without special access.
   - Target audience: 13+ (13–15, 16–17, 18+). Picking under-13 pulls the app
     into the Families program and its extra rules.
   - Content rating (IARC questionnaire): Game, no violence, no sexual content,
     no profanity, no gambling, no user-to-user chat, no sharing of location.
     Users can share decks they make with people nearby (codes and files),
     but nothing goes through a server. Expect "Everyone" / PEGI 3.
   - Data safety: **No data collected, no data shared.** The app has no
     servers, no analytics and no accounts. Photos and decks stay on the phone.
   - Government app, financial features, health: No.
   - Camera permission: used to scan deck codes and take photos for cards.
7. **Closed test** (personal accounts): Testing → Closed testing → add 12+
   testers by email or a Google Group, share the opt-in link, keep them in for
   14 days, then apply for production on the Dashboard.
8. **Production.** Promote the tested release to Production and submit for review.

## Android behaviour notes

- **Tilt** reads gravity the same way on Android as on iPhone (checked against
  expo-sensors' native code: both report screen-down as +z). Phones without a
  gravity sensor fall back to tap after 1.5 seconds, as on iPhone.
- **Back button / back swipe**: pauses a running round instead of leaving it,
  and counts as Continue on the round recap so the round is saved.
- **Sound**: Android has no silent switch for media, so sounds follow the media
  volume rather than the ringer. The in-app sound setting still turns them off.
- **Deck files**: a `.charades` file shared from the app (sent with type
  `application/x-charades`) opens straight in Charades from Gmail, WhatsApp and
  other apps that keep the file type. A file that has lost its type can still be
  opened with Import → File inside the app.
- **Permissions**: only Camera and Vibrate. Microphone, storage, media library,
  activity recognition and overlay permissions that libraries would add are
  blocked in `app.json`, so the Play listing doesn't show them.
