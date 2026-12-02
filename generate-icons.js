/* ========================================
   Essentracker - Icon Generator
   Run with: node generate-icons.js
   Requires: npm install sharp
   ======================================== */

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const sizes = [72, 96, 128, 144, 152, 192, 384, 512];
const inputSvg = path.join(__dirname, 'icons', 'icon.svg');
const outputDir = path.join(__dirname, 'icons');

async function generateIcons() {
  try {
    const svgBuffer = fs.readFileSync(inputSvg);

    for (const size of sizes) {
      const outputPath = path.join(outputDir, `icon-${size}.png`);

      await sharp(svgBuffer)
        .resize(size, size, {
          fit: 'contain',
          background: { r: 13, g: 13, b: 26, alpha: 1 }
        })
        .png()
        .toFile(outputPath);

      console.log(`✓ Generated icon-${size}.png`);
    }

    console.log('\nAll icons generated successfully!');
    console.log('Run: npx serve . to test locally');

  } catch (error) {
    console.error('Error generating icons:', error.message);
    console.log('\nMake sure to install sharp first:');
    console.log('npm install sharp');
  }
}

generateIcons();