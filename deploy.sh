#!/bin/bash

# S3 Drive Deployment Script
# This script deploys your S3 Drive to S3 + CloudFront

set -e

# Configuration
WEBSITE_BUCKET="s3-drive-website-$(date +%s)"
REGION="ap-south-1"
DISTRIBUTION_COMMENT="Personal S3 Drive Website"

echo "🚀 Deploying Personal S3 Drive to S3 + CloudFront..."
echo "Website Bucket: $WEBSITE_BUCKET"
echo "Region: $REGION"

# Create S3 bucket for website hosting
echo "📦 Creating S3 bucket for website..."
aws s3 mb s3://$WEBSITE_BUCKET --region $REGION

# Configure bucket for static website hosting
echo "🌐 Configuring static website hosting..."
aws s3 website s3://$WEBSITE_BUCKET --index-document index.html --error-document index.html

# Create bucket policy for public read access
cat > website-bucket-policy.json << EOF
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "PublicReadGetObject",
            "Effect": "Allow",
            "Principal": "*",
            "Action": "s3:GetObject",
            "Resource": "arn:aws:s3:::$WEBSITE_BUCKET/*"
        }
    ]
}
EOF

# Apply bucket policy
aws s3api put-bucket-policy --bucket $WEBSITE_BUCKET --policy file://website-bucket-policy.json

# Upload website files
echo "📤 Uploading website files..."
aws s3 sync . s3://$WEBSITE_BUCKET --exclude "*.sh" --exclude "*.md" --exclude "*.json" --exclude "test.*" --exclude "serve.py" --exclude ".git/*"

# Create CloudFront distribution
echo "☁️ Creating CloudFront distribution..."
cat > cloudfront-config.json << EOF
{
    "CallerReference": "s3-drive-$(date +%s)",
    "Comment": "$DISTRIBUTION_COMMENT",
    "DefaultCacheBehavior": {
        "TargetOriginId": "S3-$WEBSITE_BUCKET",
        "ViewerProtocolPolicy": "redirect-to-https",
        "TrustedSigners": {
            "Enabled": false,
            "Quantity": 0
        },
        "ForwardedValues": {
            "QueryString": false,
            "Cookies": {
                "Forward": "none"
            }
        },
        "MinTTL": 0,
        "DefaultTTL": 86400,
        "MaxTTL": 31536000,
        "Compress": true
    },
    "Origins": {
        "Quantity": 1,
        "Items": [
            {
                "Id": "S3-$WEBSITE_BUCKET",
                "DomainName": "$WEBSITE_BUCKET.s3-website.$REGION.amazonaws.com",
                "CustomOriginConfig": {
                    "HTTPPort": 80,
                    "HTTPSPort": 443,
                    "OriginProtocolPolicy": "http-only"
                }
            }
        ]
    },
    "Enabled": true,
    "DefaultRootObject": "index.html",
    "PriceClass": "PriceClass_100"
}
EOF

DISTRIBUTION_ID=$(aws cloudfront create-distribution --distribution-config file://cloudfront-config.json --query 'Distribution.Id' --output text)
DOMAIN_NAME=$(aws cloudfront get-distribution --id $DISTRIBUTION_ID --query 'Distribution.DomainName' --output text)

# Clean up temporary files
rm -f website-bucket-policy.json cloudfront-config.json

echo "✅ Deployment complete!"
echo ""
echo "📋 Deployment Summary:"
echo "  Website Bucket: $WEBSITE_BUCKET"
echo "  CloudFront Distribution ID: $DISTRIBUTION_ID"
echo "  CloudFront Domain: $DOMAIN_NAME"
echo "  Website URL: https://$DOMAIN_NAME"
echo ""
echo "⏳ Note: CloudFront distribution may take 10-15 minutes to fully deploy"
echo ""
echo "🌐 Your S3 Drive will be available at: https://$DOMAIN_NAME"
echo ""
echo "💡 Tips:"
echo "  - Bookmark the CloudFront URL for easy access"
echo "  - The website is now globally distributed via CloudFront"
echo "  - HTTPS is automatically enabled"
echo ""
echo "🗑️  To clean up deployment later, run: ./cleanup-deployment.sh $WEBSITE_BUCKET $DISTRIBUTION_ID"
