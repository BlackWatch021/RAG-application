# v1 High-Level Design: "Understand the Fine Print"

> How to use this file: answer each question under **Your answer:**. Short answers are fine, bullet points too.
> Hints (💡) point you in a direction; they're not the answer. If you're stuck on one, skip it and come back.
> Target scale: **50–100 users**. Design for that, and describe growth only in section 11.

---

## 0. One-line summary

**Q0.** In one or two sentences, what does this product do and for whom?

**Your answer:**
Its a RAG (Retrieval augmentation generation) application. Where user uploads their doucmetns and they can ask questions based on it. So they don't have to manually search the documents plus they can ask follow up questions too.

---

## 1. Functional requirements (what the system DOES)

**Q1.1** List everything a user can do, as "A user can …" lines. (💡 think: account, spaces, documents, chat)

**Your answer:**

1. Create Account plus manage account
2. Create space for each document
3. upload documents
4. Ask questions based on these documents
5. Follow up questions
6. Edit files

**Q1.2** How does a document get in: upload, paste, or both? Which file types in the MVP?

**Your answer:**
Both options, user can either paste the text of the document or they can upload pdf of documents. Only pdfs as of now.

**Q1.3** What does an answer look like? What must every answer include? (💡 v0 had citations and "I don't know")

**Your answer:**
Answer should be based on the text and the question asked by the user, it can't hallucinate, no chance and if it can't find the answer, then it will simply say it can't find or it doesn't know the answer.

**Q1.4** What should happen with a follow-up question like "What about my wife?" right after "Am I covered for dental?"

**Your answer:**
Since we will be sending back the previous questions plus we will be searching the db for the answer, we can simply say tht the questions is either not related or answer can't be found for it.

**Q1.5** What is NOT in the MVP? List at least 3 things you're deliberately leaving out.

**Your answer:**

1. Multiple Uploads at a time
2. Sharing with others
3. Images in pdf
4. Limited upload size
5. Effort option for the LLM model
6. Option to choose the model

---

## 2. Non-functional requirements (how WELL it does it)

**Q2.1** Latency: how long is acceptable for (a) the first words of an answer to appear, and (b) a 30-page PDF to become "ready"?

**Your answer:**
a. Becuase its just an mvp, the allowed time is 2-3 seconds, during this time we will be showing the loading state. Later on we can stream the result, so it will give user the feel that someone it typing it on the go.
b. This one toatlly depends on our conputational power, but still for large file at mvp level, I can allow upto 1-2 minutes. Meanwhile we will be showing the status of uploaded document to user.

**Q2.2** Privacy: who can see a user's documents? What do you tell users about the Gemini free tier?

**Your answer:**
Since sharing isn't the option and documents belongs to the user only, no body except the original owner can see the file. Since Gemini is used at the very last stage, asking quesetions. There for it isn't related to uploading documents right now. But when user will be asking questions. Then we will prompt that this data can be used by Gemini to improve their models.

**Q2.3** Cost: what's the monthly budget? What does that rule out?

**Your answer:**
As of now, its zero. We aren't paying any money for this.

**Q2.4** Availability: what happens if the site is down for an hour? Does it matter at this scale? (💡 also: Supabase free projects pause after a week of inactivity)

**Your answer:**
No, since its an mvp. There will be no harm in it. Plus if there is no activity, then we have to manually restart the projects in supabase.

---

## 3. Back-of-envelope numbers

### Numbers to work with (assumptions)

- **100** users in total
- **30** of them are active on a given day
- Each user uploads **5 documents**
- Each document has **30 pages**, with about **3,000 characters per page**
- Each PDF file is about **1 MB**
- Chunks are 800 characters with 150 overlap, so **a new chunk starts every 650 characters**
- Each chunk takes about **4 KB** in the database (vector + text + search index)
- Each active user sends **10 messages per day**
- Each message needs **2 Gemini calls** (1 to rewrite the question, 1 to answer it)
- Each message uses about **2,500 tokens** in total (both calls together)
- At the busiest minute, **5 users** send a message at the same time

### Limits (free tiers)

- Supabase: **500 MB** database, **1 GB** file storage
- Gemini 3.5 Flash Lite (main): **15** calls per minute, **500** calls per day
- Gemma 4 31B (backup): **30** calls per minute, **14,400** calls per day, **16,000 tokens per minute**

### Calculate

1. Total documents and total chunks.
   Total Documents = 100*5=500 documents in total
   Total Characters = 500*30\*3000=45000000 characters in total
   Total Chunks = characters / (chunk size-overlay)= 45000000/(800-150)= 69,230.76~ 69,231 chunks
2. Database size for all chunks. Does it fit in 500 MB?
   Chunks size = 69,231\* 4 = 2769kb = 276.924mb
   Yes, easily
3. File storage for all PDFs. Does it fit in 1 GB?
   File storage = 500\*1MB=500MB ~ 0.5 GB
   Yes easily
4. Gemini calls per day. Does it fit in 500? If not, how many messages per day can the whole app handle?
   Call per day = 500
   active users = 30\*10=300 messages,
   Gemini takes two rounds = 600 calls.
   so we are short by 100 calls.
5. Gemini calls at the busiest minute. Does it fit in 15 per minute?
   Depends on the interval, users are sending their messags, other wise 5 users can send messages simultaneously at the busiest hour, then it will exhaust our api easily.
6. On the Gemma backup: how many messages per minute fit in 16,000 tokens per minute?
   6.4 ~ 6 message per minute. That's manageable if single user sends singer messge each minute, other wise it will be less for the application.

> Tip: 1 KB ≈ 1,000 bytes, 1 MB ≈ 1,000 KB. Round aggressively.

**Q3.1** Which limit do you hit first? What does that mean for the design?

**Your answer:**
The **daily Gemini limit** is hit first: we need 600 calls/day but Flash Lite allows only 500. The per-minute limit is fine (10 calls at the busiest minute vs 15 allowed), and storage fits too.

(Extra API keys won't help: the limit is per Google Cloud project, not per key, and spreading across projects to dodge limits is likely against Google's terms.)

Design changes:

1. **Skip the rewrite on the first message** of a chat: there's no history, so there's nothing to rewrite.
2. **One model per job:** rewrite follow-ups with **Gemma 4 31B** (14,400/day, an easy task), answer with **Flash Lite**.
   - Flash Lite: 300 messages × 1 call = **300 calls/day**, which fits in 500 ✅
   - Gemma: at most 300 rewrites/day, which fits easily in 14,400 ✅ (about 500 tokens each, so ~32 rewrites/min fit in its 16K tokens/min)
3. **Per-user daily limit** (e.g. 15 messages/day), so one user can't use up everyone's quota.
4. **Fallback:** if Flash Lite's daily quota runs out, answer with Gemma, or show "Daily limit reached, try again tomorrow".

---

## 4. Architecture

**Q4.1** List the components and give one line each on what they do and where they run. (💡 browser, Next.js, Express, worker, Postgres + pgvector, file storage, embedding model, Gemini)

**Your answer:**

**Q4.2** Draw the boxes and arrows. ASCII is fine:

```
[Browser] → [Next.js] → ...
```

**Your answer:**

**Q4.3** Which components talk to the internet or to a paid/limited service? Which run entirely on your server?

**Your answer:**

---

## 5. Flow A: upload and ingest

**Q5.1** Write the steps from "user picks a PDF" to "document shows Ready". Number them.

**Your answer:**

**Q5.2** Which steps happen during the HTTP request, and which happen in the background? Why?

**Your answer:**

**Q5.3** How does the frontend learn that processing finished? (💡 polling every few seconds vs SSE vs WebSocket: which is simplest?)

**Your answer:**

**Q5.4** Where is the original PDF kept, and do you need to keep it at all after extraction?

**Your answer:**

**Q5.5** Pasted text vs PDF: which steps differ? How does a citation look for pasted text (no pages)?

**Your answer:**

---

## 6. Flow B: asking a question

**Q6.1** Write the steps from "user hits Send" to "answer finished streaming". Number them. (💡 history, rewrite, embed, search with space filter, prompt, Gemini, stream, save)

**Your answer:**

**Q6.2** How many past messages do you send to the LLM, and why not all of them?

**Your answer:**

**Q6.3** What does the per-space instruction (e.g. insurance vs manual) change, and where in the prompt does it go?

**Your answer:**

**Q6.4** How many chunks (top-k) do you retrieve? A space with 2 policies: how do you avoid all k chunks coming from just one of them? (💡 it's OK to answer "later")

**Your answer:**

---

## 7. Data model

**Q7.1** List the tables, their columns, and their types. (💡 users, spaces, documents, chunks, messages/conversations?)

**Your answer:**

**Q7.2** Draw the relationships (one-to-many) between the tables.

**Your answer:**

**Q7.3** What happens to the chunks when a document is deleted? And to the documents when a space is deleted? (💡 `ON DELETE CASCADE`)

**Your answer:**

**Q7.4** Which column does `documents.status` need, and what values can it have? What does each value mean?

**Your answer:**

**Q7.5** Every chunk must store something for citations. What? (💡 two things v0 didn't have)

**Your answer:**

---

## 8. API endpoints (Express)

Fill in the table. 💡 REST style: nouns in the URL, verbs as HTTP methods.

| Method | Path    | What it does   | Request body | Response |
| ------ | ------- | -------------- | ------------ | -------- |
| POST   | /spaces | create a space |              |          |
|        |         |                |              |          |
|        |         |                |              |          |

**Q8.1** Which endpoint streams, and how? (💡 SSE)

**Your answer:**

---

## 9. Limits and protection

**Q9.1** How do you stop one user from using the whole 500/day Gemini quota?

**Your answer:**

**Q9.2** What happens when the daily Gemini quota runs out? (💡 Gemma 4 31B fallback, or a friendly message)

**Your answer:**

**Q9.3** Upload limits: max file size, max pages, max documents per space? What do you reject?

**Your answer:**

**Q9.4** Auth: how does the backend know which user is calling, and stop them reading someone else's space?

**Your answer:**

---

## 10. Failure cases

For each one, say what the user sees and what the system does.

**Q10.1** The PDF is a scan (no text comes out).

**Your answer:**

**Q10.2** The server restarts halfway through processing a document.

**Your answer:**

**Q10.3** Gemini times out or returns an error mid-answer.

**Your answer:**

**Q10.4** Search finds nothing relevant to the question.

**Your answer:**

---

## 11. If it grows (written, not built)

**Q11.1** If you had 10,000 users, what breaks first, second, and third?

**Your answer:**

**Q11.2** For each one, what would you change?

**Your answer:**

---

## 12. Open decisions

**Q12.1** Auth: Supabase Auth, or your own (email + password with JWT)? Pros and cons?

**Your answer:**

**Q12.2** Hosting: where do Next.js and Express run for free? (💡 the embedding model needs ~150–300 MB of RAM)

**Your answer:**

**Q12.3** Talk to Postgres with the plain `pg` library (raw SQL), or with an ORM? Why?

**Your answer:**
