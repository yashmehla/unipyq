import mongoose from 'mongoose';

const siteStatusSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'landing',
    },
    comingSoon: {
      type: Boolean,
      default: true,
    },
    message: {
      type: String,
      default: 'Coming Soon',
    },
  },
  { timestamps: true }
);

export default mongoose.model('SiteStatus', siteStatusSchema);
