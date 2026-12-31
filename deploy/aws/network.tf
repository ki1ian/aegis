# A small network with one part, which is connected to the internet.

resource "aws_vpc" "demo" {
  cidr_block = "10.0.0.0/24"
  # CloudFront wants a name for the server, not only a number.
  enable_dns_hostnames = true
  tags                 = { Name = "aegis-demo" }
}

resource "aws_internet_gateway" "demo" {
  vpc_id = aws_vpc.demo.id
}

# Not every data center of a region has every size of server.
data "aws_ec2_instance_type_offerings" "zones" {
  location_type = "availability-zone"

  filter {
    name   = "instance-type"
    values = [local.server_size]
  }
}

resource "aws_subnet" "demo" {
  vpc_id            = aws_vpc.demo.id
  cidr_block        = aws_vpc.demo.cidr_block
  availability_zone = sort(data.aws_ec2_instance_type_offerings.zones.locations)[0]
}

resource "aws_route_table" "demo" {
  vpc_id = aws_vpc.demo.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.demo.id
  }
}

resource "aws_route_table_association" "demo" {
  subnet_id      = aws_subnet.demo.id
  route_table_id = aws_route_table.demo.id
}

# AWS keeps this list of the addresses that CloudFront calls from.
data "aws_ec2_managed_prefix_list" "cloudfront" {
  name = "com.amazonaws.global.cloudfront.origin-facing"
}

resource "aws_security_group" "server" {
  name        = "aegis-demo-server"
  description = "Only CloudFront gets in. There is no port for logging in."
  vpc_id      = aws_vpc.demo.id
}

resource "aws_vpc_security_group_ingress_rule" "cloudfront" {
  security_group_id = aws_security_group.server.id
  description       = "The website, for CloudFront only"
  prefix_list_id    = data.aws_ec2_managed_prefix_list.cloudfront.id
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
}

resource "aws_vpc_security_group_egress_rule" "downloads" {
  security_group_id = aws_security_group.server.id
  description       = "Downloads, and asking AWS for orders"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}
