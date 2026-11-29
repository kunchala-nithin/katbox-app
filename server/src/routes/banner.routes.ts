import express from 'express';
import { AuthRequest, protect } from '../middleware/auth.middleware';
import { requireAdmin } from '../middleware/requireAdmin';
import multer from 'multer';
import {
  getAllBanners,
  createBanner,
  updateBanner,
  deleteBanner,
} from '../controllers/banner.controller';

const router = express.Router();

// Memory storage — we stream buffers directly to Cloudinary.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }, // 8 MB hard cap; compression happens server-side
});

// Public customers may fetch active banners. The Admin preview can request
// inactive banners only after both JWT and MongoDB Admin-role checks pass.
const inactiveBannerGuard = (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
  if (req.query.includeInactive !== 'true') return next();
  return protect(req, res, () => requireAdmin(req, res, next));
};
router.get('/', inactiveBannerGuard, getAllBanners);

// All banner mutations are Admin-only.
router.post('/', protect, requireAdmin, upload.single('image'), createBanner);
router.put('/:id', protect, requireAdmin, upload.single('image'), updateBanner);
router.delete('/:id', protect, requireAdmin, deleteBanner);

export default router;