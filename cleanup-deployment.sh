#!/bin/bash

# Deployment Cleanup Script
# This script removes the S3 website bucket and CloudFront distribution

set -e

if [ $# -ne 2 ]; then
    echo "Usage: $0 <website-bucket-name> <distribution-id>"
    echo "Example: $0 s3-drive-website-1693123456 E1234567890ABC"
    exit 1
fi

WEBSITE_BUCKET=$1
DISTRIBUTION_ID=$2

echo "🧹 Cleaning up S3 Drive deployment..."
echo "Website Bucket: $WEBSITE_BUCKET"
echo "Distribution ID: $DISTRIBUTION_ID"

# Confirm deletion
read -p "⚠️  This will permanently delete your website deployment. Are you sure? (y/N): " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Cleanup cancelled."
    exit 1
fi

# Disable CloudFront distribution first
echo "⏸️  Disabling CloudFront distribution..."
ETAG=$(aws cloudfront get-distribution-config --id $DISTRIBUTION_ID --query 'ETag' --output text)
aws cloudfront get-distribution-config --id $DISTRIBUTION_ID --query 'DistributionConfig' > temp-config.json

# Modify config to disable distribution
python3 -c "
import json
with open('temp-config.json', 'r') as f:
    config = json.load(f)
config['Enabled'] = False
with open('temp-config.json', 'w') as f:
    json.dump(config, f)
"

aws cloudfront update-distribution --id $DISTRIBUTION_ID --distribution-config file://temp-config.json --if-match $ETAG

echo "⏳ Waiting for distribution to be disabled (this may take several minutes)..."
aws cloudfront wait distribution-deployed --id $DISTRIBUTION_ID

# Delete CloudFront distribution
echo "☁️ Deleting CloudFront distribution..."
ETAG=$(aws cloudfront get-distribution-config --id $DISTRIBUTION_ID --query 'ETag' --output text)
aws cloudfront delete-distribution --id $DISTRIBUTION_ID --if-match $ETAG

# Empty and delete S3 website bucket
echo "🗑️  Emptying website bucket..."
aws s3 rm s3://$WEBSITE_BUCKET --recursive

echo "📦 Deleting website bucket..."
aws s3 rb s3://$WEBSITE_BUCKET

# Clean up temporary files
rm -f temp-config.json

echo "✅ Deployment cleanup complete!"
echo ""
echo "Resources removed:"
echo "  ✓ CloudFront distribution deleted"
echo "  ✓ S3 website bucket and all files deleted"
echo ""
echo "💰 This should stop any ongoing charges related to the website deployment."
