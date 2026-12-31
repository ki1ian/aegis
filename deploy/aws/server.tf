locals {
  # 2 processors and 2 GB of memory. One of the sizes that AWS's free plan includes.
  server_size = "t4g.small"
}

# The newest Ubuntu 26.04 for Arm processors
data "aws_ssm_parameter" "ubuntu" {
  name = "/aws/service/canonical/ubuntu/server/26.04/stable/current/arm64/hvm/ebs-gp3/ami-id"
}

resource "aws_instance" "server" {
  ami                  = data.aws_ssm_parameter.ubuntu.insecure_value
  instance_type        = local.server_size
  subnet_id            = aws_subnet.demo.id
  iam_instance_profile = "aegis-demo-server" # from account.yaml
  user_data            = file("${path.module}/../server/prepare.sh")

  vpc_security_group_ids = [aws_security_group.server.id]

  # Slower after a long time of hard work, instead of costing more.
  credit_specification {
    cpu_credits = "standard"
  }

  # The rights of the server are for the server itself, not for the containers on it.
  metadata_options {
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }

  root_block_device {
    volume_type = "gp3"
    volume_size = 20
    encrypted   = true
  }

  tags = { Name = "aegis-demo" }

  lifecycle {
    # A newer Ubuntu is no reason to throw the server away. It installs security updates by itself.
    ignore_changes = [ami]
  }

  depends_on = [aws_route_table_association.demo]
}

# An address that stays the same when the server is stopped and started
resource "aws_eip" "server" {
  instance   = aws_instance.server.id
  depends_on = [aws_internet_gateway.demo]
}

# Where GitHub puts the finished image, and the server gets it from
resource "aws_ecr_repository" "app" {
  name         = "aegis-demo"
  force_delete = true
}

resource "aws_ecr_lifecycle_policy" "app" {
  repository = aws_ecr_repository.app.name
  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Keep the last three"
      selection    = { tagStatus = "any", countType = "imageCountMoreThan", countNumber = 3 }
      action       = { type = "expire" }
    }]
  })
}
