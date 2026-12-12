"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/CartContext";
import { useWishlist } from "@/components/WishlistContext";
import { toast } from "sonner";
import ProductImageZoom from "@/components/ProductImageZoom";
import ProductReviewsSection from "@/components/ProductReviewsSection";
import ProductCard from "@/components/ProductCard";
import { getProductMeasurements } from "@/lib/product-spec";
import { Heart, MessageCircle, PackageCheck, Ruler, ShieldCheck, ShoppingBag, Truck, Zap } from "lucide-react";

interface Product {
  id: string;
  name: string;
  description: string;
  price: string;
  image: string;
  images?: string[] | null;
  category: string;
  stock: number;
}

function isProductImage(image: string) {
  return image.startsWith("/") || image.startsWith("http") || image.startsWith("data:image/");
}

function getProductGallery(product: Product): string[] {
  if (Array.isArray(product.images) && product.images.length > 0) {
    return product.images;
  }
  if (
    product.image.includes("step-riser-01") ||
    product.name.toLowerCase().includes("step & riser tile - design 01")
  ) {
    return [
      "/step-riser/1_steps_scene.png",
      "/step-riser/2_sr1157_tile.png",
      "/step-riser/3_step_details_specs.png",
    ];
  }
  return [product.image];
}

export default function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const { addItem } = useCart();
  const { toggleItem, hasItem } = useWishlist();

  function addProductToCart() {
    if (!product) return;

    addItem({
      productId: product.id,
      name: product.name,
      price: parseFloat(product.price),
      image: product.image,
      quantity,
    });
  }

  function chatOnWhatsApp() {
    if (!product) return;

    const message = `Hi, I would like to know more about ${product.name} (Qty: ${quantity}).`;
    window.open(`https://wa.me/919120435950?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  }

  useEffect(() => {
    let active = true;
    async function fetchProductData() {
      try {
        const res = await fetch(`/api/products/${id}`);
        if (res.ok) {
          const data = await res.json();
          if (!active) return;
          setProduct(data);
          setLoading(false);

          // Load related products in the background without blocking main product render
          fetch(`/api/products?limit=24`)
            .then((allRes) => (allRes.ok ? allRes.json() : []))
            .then((allData: Product[]) => {
              if (!active || !Array.isArray(allData)) return;
              const filtered = allData.filter((p) => p.id !== id);
              filtered.sort((a, b) => (a.category === data.category ? -1 : 1));
              setRelatedProducts(filtered.slice(0, 4));
            })
            .catch(() => {});
          return;
        }
      } catch {
        // ignore
      } finally {
        if (active) setLoading(false);
      }
    }
    void fetchProductData();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20">
        <div className="animate-pulse">
          <div className="h-8 w-48 rounded bg-gray-200 dark:bg-gray-700" />
          <div className="mt-4 h-64 rounded-2xl bg-gray-200 dark:bg-gray-700" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center">
        <p className="text-lg text-gray-500 dark:text-gray-400">Product not found.</p>
        <Link href="/shop" className="mt-4 inline-block text-primary-600 hover:underline">
          Back to Shop
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 font-sans sm:py-8">
      <div className="mb-4 flex items-center justify-between sm:mb-6">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 shadow-sm transition hover:bg-stone-100 dark:border-stone-800 dark:bg-stone-900 dark:text-white sm:rounded-2xl sm:px-4 sm:py-2.5"
        >
          <span className="text-[#b49663]">←</span>
          <span>Go Back</span>
        </button>

        <Link
          href="/shop"
          className="text-xs font-bold text-[#b49663] dark:text-[#c5a059] hover:underline"
        >
          All Products & Catalog
        </Link>
      </div>

      <div className="grid gap-5 md:grid-cols-2 md:gap-10">
        {/* Product image */}
        <div className="overflow-visible rounded-xl bg-stone-100 p-1 dark:bg-stone-800 sm:rounded-2xl sm:p-2">
          {isProductImage(product.image) ? (
            <ProductImageZoom
              src={product.image}
              alt={product.name}
              galleryImages={getProductGallery(product)}
            />
          ) : (
            <div className="flex min-h-[24rem] items-center justify-center">
              <span className="text-[120px]">{product.image}</span>
            </div>
          )}
        </div>

        {/* Product info */}
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#b49663]">
            {product.category}
          </span>
          <h1 className="mt-2 text-2xl font-bold text-stone-900 dark:text-white sm:text-3xl">
            {product.name}
          </h1>
          <div className="mt-3 flex flex-wrap items-end gap-x-3 gap-y-1 sm:mt-4">
            <p className="text-3xl font-bold tracking-tight text-stone-900 dark:text-white sm:text-4xl">
              ₹{parseFloat(product.price).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </p>
            <span className="pb-1 text-xs text-stone-500 dark:text-stone-400">Product price</span>
          </div>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            Delivery and applicable taxes are shown clearly before payment.
          </p>

          {/* Product Measurements & Specifications Box */}
          {(() => {
            const specs = getProductMeasurements(product.name, product.category);
            return (
              <div className="mt-5 rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 dark:border-amber-900/40 dark:bg-amber-950/20">
                <div className="flex items-start gap-3">
                  <Ruler className="text-[#b49663] shrink-0 mt-0.5" size={20} />
                  <div className="space-y-1 text-xs">
                    <p className="font-bold text-stone-900 dark:text-white">
                      Dimensions: <span className="font-semibold text-stone-700 dark:text-stone-300">{specs.dimensions}</span>
                    </p>
                    {specs.coverage && (
                      <p className="text-stone-600 dark:text-stone-400">
                        Coverage: <span className="font-semibold text-stone-700 dark:text-stone-300">{specs.coverage}</span>
                      </p>
                    )}
                    <p className="text-stone-600 dark:text-stone-400">
                      Material: <span className="font-semibold text-stone-700 dark:text-stone-300">{specs.material}</span> • Finish: <span className="font-semibold text-stone-700 dark:text-stone-300">{specs.finish}</span>
                    </p>
                  </div>
                </div>
              </div>
            );
          })()}

          <p className="mt-5 leading-relaxed text-stone-700 dark:text-stone-300">
            {product.description}
          </p>

          <div className="mt-4 flex items-center gap-2">
            <span
              className={`inline-block rounded-full px-3.5 py-1 text-xs font-semibold ${
                product.stock > 0
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300"
              }`}
            >
              {product.stock > 0 ? `${product.stock} in stock` : "Out of Stock"}
            </span>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-2.5 border-y border-stone-200 py-5 dark:border-stone-800 sm:grid-cols-4">
            <ProductBenefit icon={<PackageCheck size={17} />} title="Genuine product" detail="Quality checked" />
            <ProductBenefit icon={<Truck size={17} />} title="Delivery support" detail="Updates at every step" />
            <ProductBenefit icon={<ShieldCheck size={17} />} title="Secure payment" detail="Protected checkout" />
            <ProductBenefit icon={<MessageCircle size={17} />} title="Expert help" detail="WhatsApp support" />
          </div>

          {product.stock > 0 && (
            <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-4 shadow-[0_14px_35px_rgba(67,49,27,0.08)] dark:border-stone-800 dark:bg-stone-900 sm:mt-8 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-stone-500 dark:text-stone-400">Choose quantity</p>
                  <p className="mt-1 text-xs text-stone-600 dark:text-stone-300">{product.stock} ready to order</p>
                </div>
                <div className="flex items-center rounded-xl border border-stone-300 bg-stone-50 p-1 dark:border-stone-700 dark:bg-stone-950">
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    aria-label="Decrease quantity"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-lg font-bold text-stone-700 transition hover:bg-white hover:text-[#b49663] dark:text-stone-200 dark:hover:bg-stone-800"
                  >
                    −
                  </button>
                  <span className="min-w-10 text-center text-sm font-bold text-stone-900 dark:text-white">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.min(product.stock, quantity + 1))}
                    aria-label="Increase quantity"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-lg font-bold text-stone-700 transition hover:bg-white hover:text-[#b49663] dark:text-stone-200 dark:hover:bg-stone-800"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  onClick={() => {
                    addProductToCart();
                    router.push("/checkout");
                  }}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#b49663] px-4 py-3 text-sm font-bold text-white shadow-md shadow-[#b49663]/20 transition hover:-translate-y-0.5 hover:bg-[#967b4b]"
                >
                  <Zap size={17} fill="currentColor" />
                  Buy Now
                </button>
                <button
                  onClick={() => {
                    addProductToCart();
                    toast.success(`${quantity} ${quantity === 1 ? "item" : "items"} added to cart`);
                  }}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#b49663] bg-[#fffdf9] px-4 py-3 text-sm font-bold text-[#8a7044] transition hover:-translate-y-0.5 hover:bg-[#f7f0e3] dark:bg-stone-950 dark:text-[#d5b575] dark:hover:bg-stone-800"
                >
                  <ShoppingBag size={17} />
                  Add to Cart
                </button>
              </div>

              <div className="mt-3 grid grid-cols-[auto_1fr] gap-3">
                <button
                  type="button"
                  onClick={() =>
                    toggleItem({
                      productId: product.id,
                      name: product.name,
                      price: parseFloat(product.price),
                      image: product.image,
                      quantity: 1,
                    })
                  }
                  aria-label={hasItem(product.id) ? "Remove from wishlist" : "Add to wishlist"}
                  className={`inline-flex h-12 w-12 items-center justify-center rounded-xl border transition ${
                    hasItem(product.id)
                      ? "border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
                      : "border-stone-200 text-stone-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-rose-950/30"
                  }`}
                >
                  <Heart size={19} fill={hasItem(product.id) ? "currentColor" : "none"} />
                </button>
                <button
                  type="button"
                  onClick={chatOnWhatsApp}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-700"
                >
                  <MessageCircle size={18} />
                  Ask an expert on WhatsApp
                </button>
              </div>
              <p className="mt-4 text-center text-[11px] leading-relaxed text-stone-500 dark:text-stone-400">
                Need product, finish, or installation guidance? Our team will help you choose with confidence.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Related / Similar Products Section */}
      {relatedProducts.length > 0 && (
        <section className="mt-10 border-t border-stone-200 pt-8 dark:border-stone-800 font-sans sm:mt-16 sm:pt-12">
          <div className="mb-5 flex items-center justify-between sm:mb-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b49663]">
                DISCOVER MORE
              </p>
              <h2 className="mt-1 font-serif text-2xl md:text-3xl font-bold text-stone-900 dark:text-white">
                More Products Like This
              </h2>
            </div>
            <Link
              href="/shop"
              className="text-xs font-bold text-[#b49663] dark:text-[#c5a059] hover:underline"
            >
              View All Catalog →
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}

      {/* Reviews Section */}
      <ProductReviewsSection productId={product.id} />
    </div>
  );
}

function ProductBenefit({ icon, title, detail }: { icon: React.ReactNode; title: string; detail: string }) {
  return (
    <div className="min-w-0">
      <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-[#f4ecdf] text-[#9a7c49] dark:bg-[#3a3022] dark:text-[#d5b575]">
        {icon}
      </div>
      <p className="truncate text-[11px] font-bold text-stone-800 dark:text-stone-100">{title}</p>
      <p className="mt-0.5 truncate text-[10px] text-stone-500 dark:text-stone-400">{detail}</p>
    </div>
  );
}
