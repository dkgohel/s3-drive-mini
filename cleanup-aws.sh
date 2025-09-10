#!/bin/bash

# Personal S3 Drive Cleanup Script
# This script will remove AWS resources created for your personal drive
# Note: This will NOT delete your bucket, only the personal-drive folder and AWS resources

set -e

echo "🧹 Cleaning up Personal S3 Drive resources..."

# Read configuration from app.js
BUCKET_NAME="goldscrapperbucket"
IDENTITY_POOL_ID=$(grep "identityPoolId:" app.js | sed "s/.*identityPoolId: '\([^']*\)'.*/\1/")

if [ -z "$IDENTITY_POOL_ID" ] || [ "$IDENTITY_POOL_ID" = "us-east-1:xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" ]; then
    echo "❌ Could not find valid Identity Pool ID. Make sure setup has been run first."
    exit 1
fi

echo "Bucket Name: $BUCKET_NAME"
echo "Identity Pool ID: $IDENTITY_POOL_ID"
echo "⚠️  Note: This will only delete the 'personal-drive' folder, not your entire bucket"

# Confirm deletion
read -p "⚠️  This will permanently delete all files in the personal-drive folder and AWS resources. Are you sure? (y/N): " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Cleanup cancelled."
    exit 1
fi

# Empty personal-drive folder only
echo "🗑️  Emptying personal-drive folder..."
aws s3 rm s3://$BUCKET_NAME/personal-drive/ --recursive

# Get identity pool details
echo "🔍 Getting identity pool details..."
IDENTITY_POOL_ROLES=$(aws cognito-identity get-identity-pool-roles --identity-pool-id $IDENTITY_POOL_ID --output json 2>/dev/null || echo "{}")
ROLE_ARN=$(echo $IDENTITY_POOL_ROLES | grep -o '"unauthenticated":"[^"]*"' | cut -d'"' -f4 || echo "")

if [ ! -z "$ROLE_ARN" ]; then
    ROLE_NAME=$(echo $ROLE_ARN | cut -d'/' -f2)
    
    echo "👤 Deleting IAM role policies..."
    aws iam delete-role-policy --role-name $ROLE_NAME --policy-name S3AccessPolicy 2>/dev/null || true
    
    echo "👤 Deleting IAM role..."
    aws iam delete-role --role-name $ROLE_NAME 2>/dev/null || true
fi

# Delete Cognito Identity Pool
echo "🔐 Deleting Cognito Identity Pool..."
aws cognito-identity delete-identity-pool --identity-pool-id $IDENTITY_POOL_ID 2>/dev/null || true

echo "✅ Cleanup complete!"
echo ""
echo "Resources removed:"
echo "  ✓ Personal-drive folder contents deleted"
echo "  ✓ IAM role and policies deleted"
echo "  ✓ Cognito Identity Pool deleted"
echo ""
echo "📦 Your bucket '$BUCKET_NAME' remains intact with other contents"
echo "💰 Personal drive charges have been stopped"
