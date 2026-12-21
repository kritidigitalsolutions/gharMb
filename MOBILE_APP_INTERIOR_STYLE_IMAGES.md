# GharMB Flutter App — Interior Design Style Images Integration Guide

Backend (`GET /api/services/catalogs`) now returns `image` and `imageUrl` (Firebase Storage CDN WebP URLs) for all 5 Interior Design styles (`All styles`, `Modern`, `Minimal`, `Classic`, `Luxury`).

---

## 1. API Endpoint & Response Structure

- **Endpoint:** `GET /api/services/catalogs` (or `GET /api/services/catalogs?category=interior`)
- **Path in JSON:**
  - `data.catalogs.interior.styles` (when calling `/api/services/catalogs`)
  - `data.catalog.styles` (when calling `/api/services/catalogs?category=interior`)

### Sample JSON (`styles[]`)
```json
{
  "id": "modern",
  "name": "Modern",
  "startingPrice": "From ₹1L",
  "gradient": "linear-gradient(135deg, #134e5e 0%, #71b280 100%)",
  "image": "https://firebasestorage.googleapis.com/v0/b/gharmb-1ce6f.firebasestorage.app/o/services%2Finterior%2Finterior-modern-1797840774131-7b7508d2.webp?alt=media&token=ee934e84-fe3a-4bbf-a556-7e091c7c1f10",
  "imageUrl": "https://firebasestorage.googleapis.com/v0/b/gharmb-1ce6f.firebasestorage.app/o/services%2Finterior%2Finterior-modern-1797840774131-7b7508d2.webp?alt=media&token=ee934e84-fe3a-4bbf-a556-7e091c7c1f10"
}
```

> All 5 items (`all`, `modern`, `minimal`, `classic`, `luxury`) include both `image` and `imageUrl`.

---

## 2. Flutter / Dart Changes Required

### Step A: Update Style Model
Add `image` / `imageUrl` to your Interior Style model:
```dart
class InteriorStyle {
  final String id;
  final String name;
  final String startingPrice;
  final String? gradient;
  final String? imageUrl;

  InteriorStyle({
    required this.id,
    required this.name,
    required this.startingPrice,
    this.gradient,
    this.imageUrl,
  });

  factory InteriorStyle.fromJson(Map<String, dynamic> json) {
    final rawImg = (json['imageUrl'] ?? json['image'] ?? '').toString().trim();
    return InteriorStyle(
      id: (json['id'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      startingPrice: (json['startingPrice'] ?? '').toString(),
      gradient: json['gradient']?.toString(),
      imageUrl: rawImg.isNotEmpty ? rawImg : null,
    );
  }
}
```

### Step B: Render Image in "Choose your style" Card (with Gradient Fallback)
Inside the style card widget, render the network image as background with a bottom dark gradient overlay so white text (`All styles`, `From ₹1L`) remains clearly readable:
```dart
ClipRRect(
  borderRadius: BorderRadius.circular(14),
  child: Stack(
    fit: StackFit.expand,
    children: [
      if (style.imageUrl != null && style.imageUrl!.isNotEmpty)
        Image.network(
          style.imageUrl!,
          fit: BoxFit.cover,
          errorBuilder: (_, __, ___) => _buildGradientFallback(style),
        )
      else
        _buildGradientFallback(style),

      // Dark bottom gradient for crisp white text contrast
      Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Colors.black.withOpacity(0.08),
              Colors.black.withOpacity(0.68),
            ],
          ),
        ),
      ),

      // Card labels (name + startingPrice) & selected checkmark
      // ...existing text & checkmark widgets
    ],
  ),
)
```

### Step C: Optional UI Cleanup (Duplicate `"All styles"` Pill)
- Backend `styles[]` already starts with `{ "id": "all", "name": "All styles" }`.
- If the top filter bar manually prepends an `"All styles"` chip before mapping `styles`, remove the hardcoded chip (or filter out `id == 'all'`) so `"All styles"` does not appear twice.

---

## 3. QA Checklist
- [ ] All 5 style cards (`All styles`, `Modern`, `Minimal`, `Classic`, `Luxury`) load their background images from `imageUrl` / `image`.
- [ ] White text (`name`, `startingPrice`) has good contrast over the image via the dark overlay.
- [ ] Fallback gradient displays cleanly if offline or if an image fails to load.
- [ ] Top filter bar shows `"All styles"` only once.
