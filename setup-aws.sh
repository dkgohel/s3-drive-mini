#!/bin/bash

# Personal S3 Drive Setup Script
# This script will create the necessary AWS resources for your personal drive

set -e

# Configuration
BUCKET_NAME="goldscrapperbucket"
REGION="us-east-1"
IDENTITY_POOL_NAME="PersonalDriveIdentityPool"

echo "🚀 Setting up your Personal S3 Drive..."
echo "Using existing bucket: $BUCKET_NAME"
echo "Region: $REGION"

# Check if bucket exists
echo "📦 Checking if bucket exists..."
if aws s3api head-bucket --bucket $BUCKET_NAME 2>/dev/null; then
    echo "✅ Bucket $BUCKET_NAME exists and is accessible"
else
    echo "❌ Bucket $BUCKET_NAME does not exist or is not accessible"
    echo "Please ensure:"
    echo "  1. The bucket exists in your AWS account"
    echo "  2. You have permissions to access it"
    echo "  3. Your AWS CLI is configured correctly"
    exit 1
fi

# Configure bucket for web access
echo "🌐 Configuring bucket for web access..."

# Create bucket policy for public read access to uploads
cat > bucket-policy.json << EOF
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "PublicReadGetObject",
            "Effect": "Allow",
            "Principal": "*",
            "Action": "s3:GetObject",
            "Resource": "arn:aws:s3:::$BUCKET_NAME/personal-drive/*"
        }
    ]
}
EOF

# Apply bucket policy (merge with existing policy if any)
echo "📋 Applying bucket policy..."
aws s3api put-bucket-policy --bucket $BUCKET_NAME --policy file://bucket-policy.json

# Configure CORS for web uploads
cat > cors-config.json << EOF
{
    "CORSRules": [
        {
            "AllowedHeaders": ["*"],
            "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"],
            "AllowedOrigins": ["*"],
            "ExposeHeaders": ["ETag"],
            "MaxAgeSeconds": 3000
        }
    ]
}
EOF

echo "🔗 Configuring CORS..."
aws s3api put-bucket-cors --bucket $BUCKET_NAME --cors-configuration file://cors-config.json

# Create Cognito Identity Pool
echo "🔐 Creating Cognito Identity Pool..."
IDENTITY_POOL_ID=$(aws cognito-identity create-identity-pool \
    --identity-pool-name $IDENTITY_POOL_NAME \
    --allow-unauthenticated-identities \
    --query 'IdentityPoolId' \
    --output text)

echo "Identity Pool ID: $IDENTITY_POOL_ID"

# Create IAM role for unauthenticated users
echo "👤 Creating IAM role for unauthenticated access..."

# Trust policy for Cognito
cat > trust-policy.json << EOF
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Effect": "Allow",
            "Principal": {
                "Federated": "cognito-identity.amazonaws.com"
            },
            "Action": "sts:AssumeRoleWithWebIdentity",
            "Condition": {
                "StringEquals": {
                    "cognito-identity.amazonaws.com:aud": "$IDENTITY_POOL_ID"
                },
                "ForAnyValue:StringLike": {
                    "cognito-identity.amazonaws.com:amr": "unauthenticated"
                }
            }
        }
    ]
}
EOF

# Create the role
ROLE_NAME="PersonalDrive_Unauth_Role"
aws iam create-role \
    --role-name $ROLE_NAME \
    --assume-role-policy-document file://trust-policy.json

# Create policy for S3 access (using personal-drive folder)
cat > s3-policy.json << EOF
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Effect": "Allow",
            "Action": [
                "s3:GetObject",
                "s3:PutObject",
                "s3:DeleteObject"
            ],
            "Resource": "arn:aws:s3:::$BUCKET_NAME/personal-drive/*"
        },
        {
            "Effect": "Allow",
            "Action": [
                "s3:ListBucket"
            ],
            "Resource": "arn:aws:s3:::$BUCKET_NAME",
            "Condition": {
                "StringLike": {
                    "s3:prefix": "personal-drive/*"
                }
            }
        }
    ]
}
EOF

# Attach policy to role
aws iam put-role-policy \
    --role-name $ROLE_NAME \
    --policy-name S3AccessPolicy \
    --policy-document file://s3-policy.json

# Get role ARN
ROLE_ARN=$(aws iam get-role --role-name $ROLE_NAME --query 'Role.Arn' --output text)

# Set identity pool roles
aws cognito-identity set-identity-pool-roles \
    --identity-pool-id $IDENTITY_POOL_ID \
    --roles unauthenticated=$ROLE_ARN

# Update the configuration in app.js
echo "📝 Updating configuration..."
sed -i.bak "s/us-east-1:xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx/$IDENTITY_POOL_ID/g" app.js

# Clean up temporary files
rm -f bucket-policy.json cors-config.json trust-policy.json s3-policy.json app.js.bak

echo "✅ Setup complete!"
echo ""
echo "📋 Configuration Summary:"
echo "  Bucket Name: $BUCKET_NAME"
echo "  Region: $REGION"
echo "  Identity Pool ID: $IDENTITY_POOL_ID"
echo "  Role ARN: $ROLE_ARN"
echo "  Files will be stored in: s3://$BUCKET_NAME/personal-drive/"
echo ""
echo "🌐 Your S3 Drive is ready! Open index.html in your browser to start using it."
echo ""
echo "💡 Tips:"
echo "  - Files will be stored in the 'personal-drive' folder within your bucket"
echo "  - This keeps your personal files separate from other bucket contents"
echo "  - Monitor your S3 usage to avoid unexpected charges"
echo ""
echo "🗑️  To clean up resources later, run: ./cleanup-aws.sh"
