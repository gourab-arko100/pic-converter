export const tools = [
  ["convert", "Convert image", "Change image formats and verify the result."],
  ["compress", "Compress image", "Reduce file size with control over quality."],
  ["resize", "Resize image", "Set new dimensions or scale by percentage."],
  ["crop", "Crop image", "Choose the part of your image to keep."],
  ["rotate", "Rotate & flip", "Correct orientation or mirror your image."],
  ["compare", "Compare images", "Inspect two images and measure differences."],
  [
    "batch",
    "Batch processing",
    "Process a queue and download the results together.",
  ],
  [
    "metadata",
    "Metadata manager",
    "Inspect camera data and export a clean copy.",
  ],
  ["favicon", "Favicon generator", "Create a browser icon and PNG icon set."],
  ["watermark", "Watermark", "Add your own text or image watermark."],
  ["base64", "Image to Base64", "Encode images or decode an image Data URL."],
  [
    "settings",
    "Settings",
    "Manage appearance and default conversion settings.",
  ],
  ["about", "About", "Learn how Pic Converter verifies image quality."],
  ["privacy", "Privacy", "Learn how Pic Converter handles your images."],
] as const;
export type Route = (typeof tools)[number][0] | "home";
