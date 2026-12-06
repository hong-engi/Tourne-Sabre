// Player reviews: free-text feedback from the deployed game.
//
// With MONGODB_URI set (runStore.connect opens the shared mongoose connection),
// reviews go to the `reviews` collection of the same Atlas database. Without a
// database they are appended to backend/logs/reviews.jsonl so local runs keep them.
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const LOG_FILE = path.join(__dirname, '../../logs/reviews.jsonl');

const reviewSchema = new mongoose.Schema({
  text: String,
  category: String,
  nickname: String,
  deviceId: String,
  ipHash: String,
  version: String,
  run: mongoose.Schema.Types.Mixed,
  userAgent: String,
  createdAt: Date,
  status: { type: String, default: 'new' },
}, { collection: 'reviews' });
reviewSchema.index({ deviceId: 1, createdAt: -1 });

const Review = mongoose.models.Review || mongoose.model('Review', reviewSchema);

class ReviewStore {
  constructor({ model = Review, file = LOG_FILE, log = console } = {}) {
    this.model = model;
    this.file = file;
    this.log = log;
  }

  get usingMongo() {
    return mongoose.connection.readyState === 1;
  }

  async hasText(deviceId, text) {
    if (!this.usingMongo) return false;
    try { return !!(await this.model.exists({ deviceId, text })); }
    catch (err) { this.log.error('Reviews: duplicate check failed:', err.message); return false; }
  }

  // Returns the stored id. Throws only if neither storage worked.
  async add(doc) {
    if (this.usingMongo) {
      try {
        const created = await this.model.create(doc);
        return String(created._id);
      } catch (err) { this.log.error('Reviews: save failed, writing to file:', err.message); }
    }
    const id = `local-${doc.createdAt.getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.appendFileSync(this.file, JSON.stringify({ id, ...doc }) + '\n');
    return id;
  }
}

module.exports = { ReviewStore, reviewStore: new ReviewStore(), Review };
