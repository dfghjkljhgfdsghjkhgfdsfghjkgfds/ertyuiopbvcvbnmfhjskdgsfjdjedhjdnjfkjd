# Cloudinary — Quick Reference Card

## Installation ✅
```bash
npm install cloudinary
# Status: Already done ✅
```

---

## Core Functions

### Upload Image
```typescript
import { uploadImage } from "@/routes/api/upload-image.server";

const { success, publicId, url, thumbnailUrl } = await uploadImage({
  fileBuffer: buffer,           // Buffer from file input
  filename: "product.jpg",      // Original filename
  folder: "products",           // Optional folder
});

if (success) {
  // Save publicId to database
  await db.insert(mediaFiles).values({
    storage_key: publicId,
    url: url,
    thumbnail_url: thumbnailUrl,
  });
}
```

### Delete Image
```typescript
import { deleteImage } from "@/routes/api/upload-image.server";

const { success } = await deleteImage({ publicId });
```

### Get URLs
```typescript
import { getThumbnailUrl, getFullSizeImageUrl } from "@/lib/cloudinary";

// Thumbnail (400x400)
const thumb = getThumbnailUrl(publicId);

// Full size (2000x2000)
const full = getFullSizeImageUrl(publicId);

// Custom size
const custom = getOptimizedImageUrl(publicId, {
  width: 800,
  height: 600,
}, 90); // quality
```

### Validate
```typescript
import { isValidImageType, isValidImageSize } from "@/lib/cloudinary";

isValidImageType("image/jpeg");      // true
isValidImageSize(5 * 1024 * 1024);   // true (5MB)
```

---

## Configuration

### Environment Variables (.env)
```env
CLOUDINARY_CLOUD_NAME=lfa8eeqy
CLOUDINARY_API_KEY=242612789928236
CLOUDINARY_API_SECRET=l2u6PpiIp2dfjfG8dm8AKRF34BU
CLOUDINARY_UPLOAD_FOLDER=lightmart
CLOUDINARY_QUALITY=85
CLOUDINARY_MAX_WIDTH=2000
CLOUDINARY_MAX_HEIGHT=2000
```

### Credentials
- Cloud Name: `lfa8eeqy`
- API Key: `242612789928236`
- API Secret: ⚠️ **NEVER expose to client**
- Dashboard: https://cloudinary.com/console/c-lfa8eeqy/dashboard

---

## Supported Formats

| Format | MIME Type | Use Case |
|--------|-----------|----------|
| JPEG | `image/jpeg` | Photos |
| PNG | `image/png` | Logos (transparency) |
| WEBP | `image/webp` | Modern browsers |
| AVIF | `image/avif` | Latest format |
| GIF | `image/gif` | Animated |
| SVG | `image/svg+xml` | Scalable graphics |

**Max file size**: 10 MB

---

## Common Patterns

### In Admin Product Form
```typescript
const [imagePublicId, setImagePublicId] = useState<string | null>(null);

// When user selects file:
const file = event.target.files?.[0];
const buffer = await file.arrayBuffer();
const result = await uploadImage({
  fileBuffer: new Uint8Array(buffer),
  filename: file.name,
  folder: "products",
});

if (result.success) {
  setImagePublicId(result.publicId);
}

// Display preview
<img src={getThumbnailUrl(imagePublicId)} alt="Preview" />

// On submit
await saveProduct({
  name: formData.name,
  imagePublicId: imagePublicId,
  // ... other fields
});
```

### In Product Display Component
```typescript
// On storefront
const product = await getProduct(id);
const imageUrl = getFullSizeImageUrl(product.imagePublicId);

<img src={imageUrl} alt={product.name} />
```

### Batch Delete
```typescript
import { deleteMultipleImages } from "@/routes/api/upload-image.server";

const ids = ["id1", "id2", "id3"];
const { success, deleted } = await deleteMultipleImages({ publicIds: ids });
console.log(`Deleted ${deleted} images`);
```

---

## URL Examples

### Thumbnail (400×400, auto format)
```
https://res.cloudinary.com/lfa8eeqy/image/upload/w_400,h_400,c_fill,q_80,f_auto/media/2026/10/uuid.jpg
```

### Full Size (2000×2000, auto format)
```
https://res.cloudinary.com/lfa8eeqy/image/upload/w_2000,h_2000,c_fill,q_85,f_auto/media/2026/10/uuid.jpg
```

### Original (No transformation)
```
https://res.cloudinary.com/lfa8eeqy/image/upload/media/2026/10/uuid.jpg
```

---

## Error Handling

```typescript
const result = await uploadImage({ /* ... */ });

if (!result.success) {
  const error = result.error;
  
  if (error.includes("file type")) {
    // Show: "Only JPG, PNG, WEBP, GIF, AVIF, SVG allowed"
  } else if (error.includes("too large")) {
    // Show: "Image must be less than 10 MB"
  } else {
    // Show: error message
  }
}
```

---

## File Storage Path

Images are stored with this structure:
```
lightmart/media/2026/10/a1b2c3d4-e5f6-7890-abcd-ef1234567890.webp
                     ↑    ↑                   ↑
                   year  month              uuid
```

**Advantages:**
- ✅ Organized by date
- ✅ No filename collisions
- ✅ Secure (no user input)
- ✅ Easy garbage collection

---

## Database Schema

```typescript
// media_files table
interface MediaFile {
  id: string;              // UUID
  storage_key: string;     // Cloudinary public ID
  filename: string;        // e.g., "product-main.jpg"
  original_name: string;   // User's filename
  mime_type: string;       // "image/jpeg"
  size_bytes: number;
  url: string;             // Full-size URL
  thumbnail_url?: string;  // 400x400 thumbnail
  alt_text?: string;       // For accessibility
  uploaded_by: string;     // user_id
  created_at: string;
  deleted_at?: string;     // Soft delete
}
```

---

## Security Checklist

✅ API secret in `.env` (never committed)  
✅ Server-side uploads only  
✅ MIME type validation (magic bytes)  
✅ File size limit (10 MB)  
✅ Public IDs are UUIDs (no user input)  
✅ SQL injection protection (Drizzle ORM)  

⚠️ **TODO:**
- SVG sanitization
- Rate limiting
- Virus scanning (optional add-on)

---

## Troubleshooting

### Upload fails with "Upload failed"
- Check internet connection
- Verify credentials in `.env`
- Check file size < 10 MB
- Verify MIME type is supported

### Image URL returns 404
- Check public ID is correct
- Verify image wasn't deleted
- Check Cloudinary account status
- Try clearing CDN cache

### Delete fails
- Verify public ID exists
- Check API credentials
- Verify permissions in Cloudinary

---

## Useful Commands

```bash
# Test URL generation
node -e "
import { getThumbnailUrl } from './src/lib/cloudinary.ts';
console.log(getThumbnailUrl('test-image'));
"

# Test validation
node -e "
import { isValidImageType } from './src/lib/cloudinary.ts';
console.log(isValidImageType('image/jpeg'));
"

# Run project tests
npm test

# Format code
npm run format

# Type check
npx tsc --noEmit
```

---

## Resources

- **Cloudinary Docs**: https://cloudinary.com/documentation/node_sdk_guide
- **Upload API**: https://cloudinary.com/documentation/image_upload_api_reference
- **Admin API**: https://cloudinary.com/documentation/admin_api_reference
- **URL Builder**: https://cloudinary.com/tools/url_builder
- **Dashboard**: https://cloudinary.com/console/c-lfa8eeqy

---

## File Locations

- **Core functions**: `src/lib/cloudinary.ts`
- **API endpoints**: `src/routes/api/upload-image.server.ts`
- **Config**: `.env` (credentials)
- **Documentation**: `CLOUDINARY-INTEGRATION-COMPLETE.md`
- **This guide**: `CLOUDINARY-QUICK-REF.md`

---

## Status

✅ **Package installed**  
✅ **Functions complete**  
✅ **Endpoints ready**  
✅ **Configuration done**  
✅ **Tests passing**  
✅ **Documentation written**  

**Ready to use!** Start integrating with admin forms.

---

Last updated: October 8, 2026
