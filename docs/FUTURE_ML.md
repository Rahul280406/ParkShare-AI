# Planned machine learning

**Nothing on this page is built.** The app uses a weighted formula today, and shows no buttons for these ideas. Each one needs real usage data first, because a model trained on the demo data would only learn invented patterns.

| Idea | Data needed first | Possible first model | Compare against |
|---|---|---|---|
| Demand forecast by area and hour | Several months of searches and bookings | Gradient boosted trees or Poisson regression | The same hour last week |
| Dynamic price suggestion | Bookings at different prices | Price response model, with limits set by the owner | The area's median price |
| Personalised ranking | Which results drivers viewed and booked | Learning to rank (LambdaMART) | Today's weighted formula |
| Chance that a request is approved | Owner decisions and response times | Logistic regression | The owner's past approval rate |
| Unusual reviews or bookings | Reports that administrators have resolved | Isolation forest, reviewed by a person | Simple rules |
| Free or occupied from a camera | Labelled photos, with consent | A small object detector | The booking calendar |

## What already helps

- Bookings, prices, reviews and administrator decisions are stored with timestamps.
- Ranking runs in a separate Python service with a versioned API, so a model can replace the formula without changing the web app.
- `recommender/evaluation` compares methods on the same requests.

## What must be added

1. A `search_events` table with the search, the results shown and the choice made, with the driver's consent and a time limit for keeping it.
2. A split by time, so a model is always tested on later data than it was trained on.
3. A comparison with the current formula before any switch. Keep the formula if the model is not clearly better.
